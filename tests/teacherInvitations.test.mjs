import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { sendTeacherInvitation } from '../src/server/teacherInvitations.js'
import { accountRoles, parentViewData } from '../src/portalRoles.js'

test('Manual send uses one fresh link per click for new and existing accounts; failures are recorded', async () => {
  for (const email of ['new@example.test','parent@example.test']) {
    const calls=[]
    const caller={rpc:async(name,args)=>{calls.push([name,args]);return {data:{id:'teacher',email,invitationId:'nonce'}}}}
    const mailer={auth:{signInWithOtp:async(args)=>{calls.push(['mail',args]);return {error:null}}}}
    assert.equal(calls.length,0)
    await sendTeacherInvitation({caller,mailer,teacherId:'teacher',siteUrl:'https://school.example'})
    assert.deepEqual(calls.map(item=>item[0]),['reserve_teacher_invitation','mail','finish_teacher_invitation'])
    assert.equal(calls[1][1].email,email)
    assert.equal(calls[1][1].options.emailRedirectTo,'https://school.example/teacher-activate?teacher=teacher&invitation=nonce')
    assert.equal(calls[2][1].p_sent,true)
    calls.length=0
    mailer.auth.signInWithOtp=async()=>({error:{message:'Mail limit'}})
    await assert.rejects(sendTeacherInvitation({caller,mailer,teacherId:'teacher',siteUrl:'https://school.example'}),/Mail limit/)
    assert.equal(calls.at(-1)[1].p_sent,false)
    caller.rpc=async()=>({error:new Error('Admin only')})
    let sends=0
    mailer.auth.signInWithOtp=async()=>{sends++;return {}}
    await assert.rejects(sendTeacherInvitation({caller,mailer,teacherId:'teacher',siteUrl:'https://school.example'}),/Admin only/)
    assert.equal(sends,0)
  }
})

test('Role selection is additive; parent view includes only that family',()=>{
  assert.deepEqual(accountRoles({roles:['teacher','parent','teacher','forged']}),['teacher','parent'])
  const own={id:'own',parent_id:'family'},other={id:'other',parent_id:'other'}
  const data={profiles:[{id:'family'},{id:'other'}],students:[own,other],applications:[own,other],invoices:[own,other],transportRequests:[own,other],portalMessages:[own,other],payments:[{invoices:own},{invoices:other}],enrollments:[{students:own},{students:other}]}
  const original=structuredClone(data)
  const visible=parentViewData(data,'family')
  for(const key of Object.keys(data))assert.equal(visible[key].length,1,key)
  assert.deepEqual(data,original)
})

test('Invitations require an admin click and verified recipient; parent records and roles survive activation',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  try {
    await db.exec(`create role anon;create role authenticated;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;`)
    await db.exec((await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;',''))
    const migration=await readFile(new URL('../supabase/migrations/20261204010300_teacher_invitations.sql',import.meta.url),'utf8')
    await db.exec(migration);await db.exec(migration)
    await db.exec(`insert into auth.users(id,email,email_confirmed_at) values('${id(1)}','admin@example.test',now()),('${id(2)}','parent@example.test',now()),('${id(3)}','other@example.test',now()),('${id(4)}','new@example.test',null);
      insert into profiles(id,role,full_name,email) values('${id(1)}','admin','Admin','admin@example.test'),('${id(2)}','parent','Parent','parent@example.test'),('${id(3)}','parent','Other','other@example.test');
      insert into teachers(id,full_name,email,phone) values('${id(11)}','Parent Teacher','parent@example.test','555-0100'),('${id(12)}','New Teacher','new@example.test','555-0101');
      insert into students(id,parent_id,full_name,grade) values('${id(21)}','${id(2)}','Child','Grade 1');
      insert into invoices(id,parent_id,student_id,total_cents,status) values('${id(31)}','${id(2)}','${id(21)}',50000,'unpaid');
      grant usage on schema public,auth to authenticated;
      grant select,insert,update,delete on teachers,profiles to authenticated;`)
    const identity=async user=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user]);await db.exec('set role authenticated')}
    const access=async()=>(await db.query('select portal_access() as result')).rows[0].result
    const reserve=async teacher=>(await db.query('select reserve_teacher_invitation($1) as result',[teacher])).rows[0].result
    const finish=async invitation=>db.query('select finish_teacher_invitation($1,$2,true)',[invitation.id,invitation.invitationId])
    const accept=async invitation=>db.query('select accept_teacher_invitation($1,$2)',[invitation.id,invitation.invitationId])
    const context=async invitation=>(await db.query('select teacher_invitation_context($1,$2) as result',[invitation.id,invitation.invitationId])).rows[0].result
    await identity(id(2))
    assert.deepEqual((await access()).roles,['parent'])
    await assert.rejects(reserve(id(11)),/只有管理员/)
    await assert.rejects(db.exec("update profiles set role='admin' where id=auth.uid()"),/账号身份/)
    await identity(id(1))
    assert.equal((await db.query('select invitation_sent_at from teachers where id=$1',[id(11)])).rows[0].invitation_sent_at,null)
    const invitation=await reserve(id(11))
    await assert.rejects(reserve(id(11)),/一分钟/)
    await identity(id(2));await assert.rejects(accept(invitation),/邀请无效/)
    await identity(id(1));await finish(invitation)
    await identity(id(3));await assert.rejects(accept(invitation),/邀请无效/)
    await identity(id(2))
    assert.equal((await context(invitation)).canKeepLogin,true)
    await accept(invitation);await accept(invitation)
    assert.deepEqual((await access()).roles,['teacher','parent'])
    assert.equal((await db.query('select role from profiles where id=auth.uid()')).rows[0].role,'parent')
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int as n from students')).rows[0].n,1)
    assert.equal((await db.query('select total_cents,parent_id from invoices')).rows[0].total_cents,50000)
    await identity(id(1))
    await db.query("update teachers set invitation_requested_at=now()-interval '61 seconds' where id=$1",[id(11)])
    const resend=await reserve(id(11));assert.notEqual(resend.invitationId,invitation.invitationId)
    await finish(resend)
    await identity(id(2));await assert.rejects(accept(invitation),/邀请无效/);await accept(resend)
    await identity(id(1))
    const fresh=await reserve(id(12));await finish(fresh)
    await identity(id(4));await assert.rejects(accept(fresh),/确认登录邮箱/)
    await db.exec('reset role');await db.query('update auth.users set email_confirmed_at=now() where id=$1',[id(4)])
    await identity(id(4));assert.equal((await context(fresh)).canKeepLogin,false)
    await accept(fresh);assert.deepEqual((await access()).roles,['teacher','parent'])
    await identity(id(1));await db.query('update teachers set active=false where id=$1',[id(11)])
    await identity(id(2));assert.deepEqual((await access()).roles,['parent'])
    await identity(id(1));await db.query("update teachers set email='replacement@example.test' where id=$1",[id(12)])
    await identity(id(4));assert.deepEqual((await access()).roles,['parent']);await assert.rejects(accept(fresh),/邀请无效/)
    await db.exec('reset role;set role anon');await assert.rejects(db.query('select portal_access()'),/permission denied/)
  }finally{await db.close()}
})
