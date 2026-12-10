import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('QA signup requires mail readiness and an enabled test email, delegates the school switch and hides the allowlist',async()=>{
 const db=new PGlite()
 try {
  await db.exec(`create role anon;create role authenticated;create role supabase_auth_admin;
   grant usage on schema public to anon,authenticated,supabase_auth_admin;
   create table public.test_switch(is_open boolean);insert into test_switch values(true);
   create function public.hook_registration_policy(event jsonb) returns jsonb language sql security definer as $$
    select case when (select is_open from public.test_switch) then '{}'::jsonb else '{"error":{"http_code":403,"message":"Registration closed"}}'::jsonb end
   $$;revoke all on function public.hook_registration_policy(jsonb) from public;grant execute on function public.hook_registration_policy(jsonb) to supabase_auth_admin;`)
  const migration=await readFile(new URL('../supabase/qa/registration-testing.sql',import.meta.url),'utf8')
  await assert.rejects(db.exec(migration),/restricted to the QA/);await db.exec('rollback')
  await db.exec('create schema qa_environment;create table qa_environment.schema_migrations(name text)')
  await db.exec(migration);await db.exec(migration)
  const gate=async(email,provider='email')=>{
   await db.exec('reset role;set role supabase_auth_admin')
   return (await db.query('select public.hook_qa_registration_policy($1) result',[{user:{email,app_metadata:{provider}}}])).rows[0].result
  }
  assert.match((await gate('tester@example.test')).error.message,/尚未配置/)
  await db.exec("reset role;update qa_environment.registration_control set email_ready=true;insert into qa_environment.registration_testers values('tester@example.test',true)")
  assert.deepEqual(await gate('TESTER@example.test'),{})
  assert.match((await gate('other@example.test')).error.message,/测试名单/)
  assert.match((await gate('tester@example.test','google')).error.message,/Google/)
  await db.exec('reset role;update public.test_switch set is_open=false')
  assert.match((await gate('tester@example.test')).error.message,/Registration closed/)
  await db.exec('reset role;update public.test_switch set is_open=true;update qa_environment.registration_testers set enabled=false')
  assert.match((await gate('tester@example.test')).error.message,/测试名单/)
  for(const role of ['anon','authenticated']) {
   await db.exec('reset role;set role '+role)
   assert.equal((await db.query('select public.qa_registration_email_ready() ready')).rows[0].ready,true)
   await assert.rejects(db.query('select * from qa_environment.registration_testers'),/permission denied/)
   await assert.rejects(db.query("select public.hook_qa_registration_policy('{}')"),/permission denied/)
  }
 }finally{await db.close()}
})
