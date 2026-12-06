import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Co-manager names disclose only accepted managing counterparts for each child',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for (const name of ['20261031_registration_credit_stripe.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(`
      insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','manager@example.test',now()),('${id(3)}','viewer@example.test',now()),('${id(4)}','payer@example.test',now()),('${id(5)}','pending@example.test',now()),('${id(6)}','outsider@example.test',now()),('${id(7)}','second@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Name '||right(id::text,1),email,'Private Phone' from auth.users;
      insert into students(id,parent_id,full_name,grade) values('${id(10)}','${id(1)}','Shared Child','Grade 1'),('${id(11)}','${id(1)}','Unshared Child','Grade 2'),('${id(12)}','${id(1)}','Archived Child','Grade 3');
      update students set deleted_at=now() where id='${id(12)}';
      insert into student_guardians(student_id,parent_id,granted_by) values('${id(10)}','${id(2)}','${id(1)}'),('${id(10)}','${id(3)}','${id(1)}'),('${id(10)}','${id(4)}','${id(1)}'),('${id(10)}','${id(7)}','${id(1)}'),('${id(12)}','${id(2)}','${id(1)}');
      insert into parent_sharing_permissions(owner_id,recipient_email,permission) values('${id(1)}','manager@example.test','manage'),('${id(1)}','viewer@example.test','view'),('${id(1)}','payer@example.test','pay'),('${id(1)}','pending@example.test','manage'),('${id(1)}','second@example.test','manage');`)
    const migration=await sql('migrations/20261205100000_student_comanager_names.sql')
    await db.exec(migration);await db.exec(migration)
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('set role authenticated')}
    const names=async()=>(await db.query('select my_student_comanager_names() as value')).rows[0].value
    await identity(1)
    assert.deepEqual(await names(),{[id(10)]:['Name 2','Name 7']})
    await identity(2)
    assert.deepEqual(await names(),{[id(10)]:['Name 1']},'guardian cannot see other guardians or unshared siblings')
    for (const n of [3,4,5,6]) {await identity(n);assert.deepEqual(await names(),{})}
    await db.exec("reset role;update profiles set full_name='Updated Name' where email='manager@example.test'")
    await identity(1);assert.deepEqual(await names(),{[id(10)]:['Name 7','Updated Name']})
    await db.exec("reset role;update parent_sharing_permissions set permission='view' where recipient_email='manager@example.test'")
    await identity(2);assert.deepEqual(await names(),{})
    await db.exec(`reset role;delete from student_guardians where parent_id='${id(7)}'`)
    await identity(1);assert.deepEqual(await names(),{})
    await db.exec('reset role;set role anon')
    await assert.rejects(names(),/permission denied/)
  } finally {await db.close()}
})
