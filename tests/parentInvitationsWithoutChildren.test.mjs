import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { sendParentInvitation } from '../src/server/parentInvitations.js'

test('Parents can connect before having children, with explicit future sharing and no restoration through old invitations',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async file=>(await readFile(new URL(`../supabase/${file}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for(const name of ['20261031_registration_credit_stripe.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql','20261205030000_invite_parent_without_children.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(await sql('migrations/20261205030000_invite_parent_without_children.sql'))
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','guest@example.test',now()),('${id(3)}','pending@example.test',now()),('${id(4)}','unverified@example.test',null);
      insert into profiles(id,full_name,email,phone,parent_profile_completed_at) select id,'Parent',email,'555',now() from auth.users;
      update profiles set phone='',parent_profile_completed_at=null where id='${id(2)}';`)
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
    const save=(name,emails=[])=>rpc('save_my_student',[JSON.stringify({full_name:name,grade:'Grade 1'}),emails])
    const throttle=async()=>{await db.exec("reset role;update parent_invitations set requested_at=now()-interval '2 minutes';set role authenticated")}
    await identity(4);await assert.rejects(rpc('reserve_parent_invitation',['guest@example.test',[],'view']),/邮箱验证/)
    await identity(2);await assert.rejects(rpc('reserve_parent_invitation',['owner@example.test',[],'view']),/完整的本人资料/)
    await identity(1)
    assert.equal((await db.query('select count(*)::int n from students')).rows[0].n,0)
    const invitation=await rpc('reserve_parent_invitation',['guest@example.test',[],'pay'])
    await rpc('finish_parent_invitation',[invitation.id,true])
    await identity(2)
    const received=(await rpc('my_parent_invitation_records'))[0]
    assert.equal(received.permission,'pay');assert.deepEqual(received.students,[])
    await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/完整的本人资料/)
    await db.exec(`reset role;update profiles set phone='555' where id='${id(2)}'`)
    await identity(2);await rpc('accept_parent_invitation',[invitation.id])
    assert.deepEqual(await rpc('my_accessible_student_ids'),[])
    assert.equal((await rpc('my_parent_sharing_accounts'))[0].email,'owner@example.test')
    await identity(1)
    const contact=(await rpc('my_parent_sharing_accounts'))[0]
    assert.equal(contact.email,'guest@example.test');assert.equal(contact.accepted,true);assert.equal(contact.permission,'pay');assert.deepEqual(contact.student_ids,[])
    const privateChild=await save('Private Child')
    const shared=await save('Shared Later',['guest@example.test'])
    await identity(2)
    assert.equal(await rpc('can_manage_student',[privateChild.id]),false)
    assert.equal(await rpc('can_manage_student',[shared.id]),true)
    assert.equal((await rpc('my_student_permissions'))[shared.id],'pay')
    await identity(1);await throttle()
    const pending=await rpc('reserve_parent_invitation',['pending@example.test',[],'manage']);await rpc('finish_parent_invitation',[pending.id,true])
    assert.equal((await rpc('my_parent_sharing_accounts')).find(x=>x.email==='pending@example.test').accepted,false)
    const pendingChild=await save('Shared Before Acceptance',['pending@example.test'])
    await identity(3)
    assert.equal(await rpc('can_manage_student',[pendingChild.id]),false)
    await rpc('accept_parent_invitation',[pending.id])
    assert.equal(await rpc('can_manage_student',[pendingChild.id]),true)
    assert.equal(await rpc('can_manage_student',[shared.id]),false)
    // Removing and accepting a NEW empty invite re-establishes the contact,
    // but never brings back the previously shared children.
    await identity(1);await rpc('remove_shared_parent',['guest@example.test']);await throttle()
    const fresh=await rpc('reserve_parent_invitation',['guest@example.test',[],'view']);await rpc('finish_parent_invitation',[fresh.id,true])
    await identity(2);await assert.rejects(rpc('accept_parent_invitation',[invitation.id]),/已被移除/)
    await rpc('accept_parent_invitation',[fresh.id])
    assert.deepEqual(await rpc('my_accessible_student_ids'),[])
    await identity(1)
    const latest=await save('New Shared Child',['guest@example.test'])
    await identity(2);assert.deepEqual(await rpc('my_accessible_student_ids'),[latest.id]);assert.equal((await rpc('my_student_permissions'))[latest.id],'view')
    await identity(1)
    await assert.rejects(rpc('reserve_parent_invitation',['guest@example.test',[latest.id,id(999)],'view']),/自己建立/)
    await throttle();assert.ok((await rpc('reserve_parent_invitation',['unverified@example.test'])).id)
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int n from students')).rows[0].n,4)
    assert.equal((await db.query('select count(*)::int n from applications')).rows[0].n,0)
    assert.equal((await db.query('select count(*)::int n from invoices')).rows[0].n,0)
    await db.exec("select set_config('request.jwt.claim.sub','',false);set role anon");await assert.rejects(rpc('reserve_parent_invitation',['guest@example.test',[],'view']),/permission denied/)
  } finally {await db.close()}
})

test('Email-only invitations send the selected tier and an empty child selection',async()=>{
  const calls=[]
  const caller={rpc:async(name,args)=>{calls.push({name,args});return name==='reserve_parent_invitation'?{data:{id:'invite',email:'guest@example.test'}}:{}}}
  const mailer={auth:{signInWithOtp:async()=>({})}}
  await sendParentInvitation({caller,mailer,email:'guest@example.test',permission:'pay',siteUrl:'https://school.example.test'})
  assert.deepEqual(calls[0],{name:'reserve_parent_invitation',args:{p_email:'guest@example.test',p_student_ids:[],p_permission:'pay'}})
  assert.equal(calls[1].args.p_sent,true)
})
