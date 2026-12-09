import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {requireConfirmedEmail} from '../src/registrationPolicy.js'

test('Registration gate enforces verified admin changes, email/Google closure and genuine invitation exceptions',async()=>{
 const db=new PGlite()
 const admin='00000000-0000-0000-0000-000000000001',parent='00000000-0000-0000-0000-000000000002'
 try {
  await db.exec(`create role anon;create role authenticated;create role supabase_auth_admin;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
   insert into auth.users values('${admin}',now()),('${parent}',now());
   create function public.is_admin() returns boolean language sql stable as $$select auth.uid()='${admin}'::uuid$$;
   create table teachers(active boolean,email text,invitation_id uuid,invitation_accepted_at timestamptz,invitation_sent_at timestamptz,invitation_requested_at timestamptz);
   create table parent_invitations(recipient_email text,revoked_at timestamptz,accepted_at timestamptz,sent_at timestamptz,requested_at timestamptz);
   alter table teachers enable row level security;alter table parent_invitations enable row level security;
   grant usage on schema public,auth to anon,authenticated;`)
  const migration=await readFile(new URL('../supabase/migrations/20261209010000_registration_policy.sql',import.meta.url),'utf8')
  await db.exec(migration);await db.exec(migration)
  const identity=async(user,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user || '']);await db.exec('set role '+role)}
  const toggle=open=>db.query('select public.set_registration_open($1) result',[open])
  const hook=async(email,provider='email',metadata={full_name:'Test Parent',phone:'5550100'})=>{
   await identity(null,'supabase_auth_admin')
   return (await db.query('select public.hook_registration_policy($1) result',[{user:{email,app_metadata:{provider},user_metadata:metadata}}])).rows[0].result
  }
  for(const provider of ['email','google'])assert.equal((await hook('new@example.test',provider)).error.http_code,403)
  assert.equal((await hook('new@example.test','email',{invited:true,role:'admin'})).error.http_code,403)
  await identity(null,'anon');assert.equal((await db.query('select registration_is_open() result')).rows[0].result,false)
  await assert.rejects(toggle(true),/permission denied/)
  await assert.rejects(db.query("select hook_registration_policy('{}')"),/permission denied/)
  await assert.rejects(db.exec('update registration_settings set is_open=true'),/permission denied/)
  await identity(parent);await assert.rejects(toggle(true),/管理员/)
  await identity(admin);await toggle(true)
  assert.deepEqual(await hook('new@example.test'),{})
  assert.deepEqual(await hook('new@example.test','google',{}),{})
  assert.equal((await hook('new@example.test','email',{full_name:'Name'})).error.http_code,400)
  assert.equal((await hook('new@example.test','email',{full_name:'Name',phone:' '})).error.http_code,400)
  assert.equal((await hook('new@example.test','anonymous')).error.http_code,403)
  await identity(admin);await toggle(false)
  await db.exec(`reset role;insert into teachers values(true,'teacher@example.test',gen_random_uuid(),null,null,now());
    insert into parent_invitations values('shared@example.test',null,null,null,now());`)
  assert.deepEqual(await hook('TEACHER@example.test','email',{}),{})
  assert.deepEqual(await hook('shared@example.test','email',{}),{})
  await db.exec(`reset role;update teachers set active=false;update parent_invitations set revoked_at=now()`)
  assert.equal((await hook('teacher@example.test')).error.http_code,403)
  assert.equal((await hook('shared@example.test')).error.http_code,403)
  await db.exec(`reset role;update teachers set active=true,invitation_requested_at=now()-interval '1 day';
    update parent_invitations set revoked_at=null,requested_at=now()-interval '1 day'`)
  assert.equal((await hook('teacher@example.test')).error.http_code,403)
  assert.equal((await hook('shared@example.test')).error.http_code,403)
  await db.exec(`reset role;update teachers set invitation_sent_at=now();update parent_invitations set sent_at=now()`)
  assert.deepEqual(await hook('teacher@example.test','google'),{})
  assert.deepEqual(await hook('shared@example.test','google'),{})
  await db.exec(`reset role;update teachers set invitation_sent_at=now()-interval '8 days';update parent_invitations set sent_at=now()-interval '8 days'`)
  assert.equal((await hook('teacher@example.test')).error.http_code,403)
  assert.equal((await hook('shared@example.test')).error.http_code,403)
  await db.exec(`reset role;delete from registration_settings`)
  assert.equal((await hook('new@example.test')).error.http_code,403)
  await identity(admin);await db.exec('reset role');await db.exec(`update auth.users set email_confirmed_at=null where id='${admin}'`)
  await identity(admin);await assert.rejects(toggle(true),/已验证邮箱/)
 }finally{await db.close()}
})

test('Unconfirmed sessions are signed out; confirmation-pending signup and verified login remain valid',async()=>{
 let calls=0;const auth={signOut:async()=>{calls++}}
 await assert.rejects(requireConfirmedEmail(auth,{data:{session:{access_token:'test'},user:{email_confirmed_at:null}}}),/邮箱验证/)
 assert.equal(calls,1)
 assert.deepEqual(await requireConfirmedEmail(auth,{data:{session:null,user:{email_confirmed_at:null}}}),{session:null,user:{email_confirmed_at:null}})
 const data={session:{access_token:'test'},user:{email_confirmed_at:'2026-12-09'}}
 assert.equal(await requireConfirmedEmail(auth,{data}),data);assert.equal(calls,1)
})
