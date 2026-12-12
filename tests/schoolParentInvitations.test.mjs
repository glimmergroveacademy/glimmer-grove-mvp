import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {schoolInvitationPage,schoolInvitationContext,acceptSchoolInvitation} from '../src/schoolParentInvitations.js'
import {sendSchoolParentRegistrationInvitation} from '../src/server/schoolParentInvitations.js'

test('School invitations require an admin, a sent valid link and its verified recipient; pending entries never open registration',async()=>{
 const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 const file=name=>readFile(new URL('../supabase/'+name,import.meta.url),'utf8')
 const rpc=async(name,args=[]) => (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
 const identity=async(n,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[n?id(n):'']);await db.exec('set role '+role)}
 const hook=async(email,qa=false,provider='email')=>{await identity(null,'supabase_auth_admin');return rpc(qa?'hook_qa_registration_policy':'hook_registration_policy',[{user:{email,app_metadata:{provider},user_metadata:{}}}])}
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create role supabase_auth_admin;
   create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,encrypted_password text,raw_app_meta_data jsonb default '{"provider":"email"}',raw_user_meta_data jsonb default '{}');
   create table auth.identities(user_id uuid,provider text);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table profiles(id uuid primary key references auth.users(id),role text,full_name text,email text,phone text);
   create function is_admin() returns boolean language sql stable security definer as $$select exists(select 1 from public.profiles where id=auth.uid() and role='admin')$$;
   create table teachers(active boolean,email text,invitation_id uuid,invitation_accepted_at timestamptz,invitation_sent_at timestamptz,invitation_requested_at timestamptz);
   create table parent_invitations(recipient_email text,revoked_at timestamptz,accepted_at timestamptz,sent_at timestamptz,requested_at timestamptz);
   alter table teachers enable row level security;alter table parent_invitations enable row level security;
   grant usage on schema public,auth to anon,authenticated;
   insert into auth.users(id,email,email_confirmed_at,encrypted_password) values('${id(1)}','admin@example.test',now(),'admin-hash'),('${id(2)}','other@example.test',now(),'other-hash');
   insert into profiles values('${id(1)}','admin','School','admin@example.test','555'),('${id(2)}','parent','Other','other@example.test','555');`)
  for(const name of ['20261209010000_registration_policy.sql','20261210010000_email_first_registration.sql','20261210020000_registration_password_completion.sql','20261212010000_school_parent_registration_invitations.sql','20261212020000_preserve_google_invitation_login.sql'])await db.exec(await file('migrations/'+name))
  await identity(2);await assert.rejects(rpc('admin_add_school_parent_invitation',['child@example.test']),/管理员/)
  await assert.rejects(rpc('admin_school_parent_invitations'),/管理员/)
  await db.exec('set role anon');await assert.rejects(rpc('admin_add_school_parent_invitation',['x@example.test']),/permission denied/)
  await identity(1);const invitationId=await rpc('admin_add_school_parent_invitation',[' New@Example.Test '])
  assert.equal(await rpc('admin_add_school_parent_invitation',['new@example.test']),invitationId)
  assert.equal((await rpc('admin_school_parent_invitations')).length,1)
  assert.equal((await hook('new@example.test')).error.http_code,403)
  await db.exec('reset role;create schema qa_environment;create table qa_environment.schema_migrations(name text)')
  await db.exec(await file('qa/registration-testing.sql'))
  await db.exec('update qa_environment.registration_control set email_ready=true')
  assert.equal((await hook('new@example.test',true)).error.http_code,403)
  await identity(1);let pending=await rpc('reserve_school_parent_registration_invitation',[invitationId])
  await assert.rejects(rpc('reserve_school_parent_registration_invitation',[invitationId]),/频繁/)
  assert.deepEqual(await hook('new@example.test'),{})
  assert.deepEqual(await hook('new@example.test',true),{})
  assert.equal((await hook('new@example.test',true,'google')).error.http_code,403)
  await identity(1);await rpc('finish_school_parent_registration_invitation',[invitationId,pending.reservation_id,false,'SMTP unavailable'])
  assert.equal((await hook('new@example.test')).error.http_code,403)
  await identity(1);pending=await rpc('reserve_school_parent_registration_invitation',[invitationId])
  await rpc('finish_school_parent_registration_invitation',[invitationId,pending.reservation_id,true,''])
  const listed=(await rpc('admin_school_parent_invitations'))[0]
  assert.equal(listed.state,'sent');assert.equal(listed.send_count,1)
  for(const secret of ['delivery_token','pending_token','token','reservation_id'])assert.equal(secret in listed,false)
  await assert.rejects(rpc('finish_school_parent_registration_invitation',[invitationId,pending.reservation_id,true,'']),/状态已变化/)
  await identity(2);await assert.rejects(rpc('school_parent_invitation_context',[invitationId,pending.token]),/无效或已过期/)
  await db.exec(`reset role;insert into auth.users(id,email,raw_user_meta_data) values('${id(3)}','new@example.test','{"registration_flow":"email_first_v1"}');insert into auth.identities values('${id(3)}','email');`)
  await identity(3);await assert.rejects(rpc('school_parent_invitation_context',[invitationId,pending.token]),/验证邮箱/)
  await db.exec(`reset role;update auth.users set email_confirmed_at=now() where id='${id(3)}'`)
  await identity(3);assert.equal((await rpc('school_parent_invitation_context',[invitationId,pending.token])).password_required,true)
  await assert.rejects(rpc('accept_school_parent_registration_invitation',[invitationId,pending.token]),/设置并确认/)
  await assert.rejects(rpc('school_parent_invitation_context',[invitationId,id(99)]),/无效或已过期/)
  await db.exec(`reset role;update auth.users set encrypted_password='chosen-password-hash' where id='${id(3)}'`)
  await identity(3);await rpc('accept_school_parent_registration_invitation',[invitationId,pending.token])
  await rpc('accept_school_parent_registration_invitation',[invitationId,pending.token])
  await identity(1);assert.equal((await rpc('admin_school_parent_invitations'))[0].state,'activated')
  await assert.rejects(rpc('reserve_school_parent_registration_invitation',[invitationId]),/已完成激活/)
  const existing=await rpc('admin_add_school_parent_invitation',['other@example.test']),reserved=await rpc('reserve_school_parent_registration_invitation',[existing])
  await rpc('finish_school_parent_registration_invitation',[existing,reserved.reservation_id,true,''])
  await identity(2);assert.equal((await rpc('school_parent_invitation_context',[existing,reserved.token])).password_required,false)
  await rpc('accept_school_parent_registration_invitation',[existing,reserved.token])
  await db.exec('reset role');assert.equal((await db.query(`select encrypted_password from auth.users where id='${id(2)}'`)).rows[0].encrypted_password,'other-hash')
  assert.equal((await db.query(`select full_name from profiles where id='${id(2)}'`)).rows[0].full_name,'Other')
  assert.equal((await db.query('select count(*) n from parent_invitations')).rows[0].n,0)
  await db.exec(`insert into auth.users(id,email,email_confirmed_at,encrypted_password,raw_app_meta_data) values('${id(4)}','google@example.test',now(),'','{"provider":"google"}');insert into auth.identities values('${id(4)}','google'),('${id(4)}','email');insert into profiles values('${id(4)}','teacher','Existing Teacher','google@example.test','555');`)
  await identity(1);const googleId=await rpc('admin_add_school_parent_invitation',['google@example.test']),google=await rpc('reserve_school_parent_registration_invitation',[googleId]);await rpc('finish_school_parent_registration_invitation',[googleId,google.reservation_id,true,''])
  await identity(4);assert.equal((await rpc('school_parent_invitation_context',[googleId,google.token])).password_required,false)
  await rpc('accept_school_parent_registration_invitation',[googleId,google.token])
  await db.exec('reset role');assert.equal((await db.query(`select role from profiles where id='${id(4)}'`)).rows[0].role,'teacher')
  assert.equal((await db.query(`select encrypted_password from auth.users where id='${id(4)}'`)).rows[0].encrypted_password,'')
  await identity(1);const resendId=await rpc('admin_add_school_parent_invitation',['resend@example.test'])
  let first=await rpc('reserve_school_parent_registration_invitation',[resendId]);await rpc('finish_school_parent_registration_invitation',[resendId,first.reservation_id,true,''])
  await db.exec(`reset role;update school_parent_registration_invitations set sent_at=now()-interval '2 minutes' where id='${resendId}'`)
  await identity(1);const retry=await rpc('reserve_school_parent_registration_invitation',[resendId]);await rpc('finish_school_parent_registration_invitation',[resendId,retry.reservation_id,false,'failed'])
  await db.exec('reset role');assert.equal((await db.query('select delivery_token from school_parent_registration_invitations where id=$1',[resendId])).rows[0].delivery_token,first.token)
  await identity(1);const replacement=await rpc('reserve_school_parent_registration_invitation',[resendId]);await rpc('finish_school_parent_registration_invitation',[resendId,replacement.reservation_id,true,''])
  await db.exec('reset role');assert.equal((await db.query('select delivery_token from school_parent_registration_invitations where id=$1',[resendId])).rows[0].delivery_token,replacement.token)
  await db.exec(`update school_parent_registration_invitations set expires_at=now()-interval '1 minute' where id='${resendId}'`)
  assert.equal((await hook('resend@example.test')).error.http_code,403)
 }finally{await db.close()}
})

test('Invitation sender records delivery failure without marking a draft sent; links target school activation',async()=>{
 const calls=[],id='00000000-0000-0000-0000-000000000001',token='00000000-0000-0000-0000-000000000002'
 const caller={rpc:async(name,args)=>{calls.push([name,args]);return name.startsWith('reserve')?{data:{id,email:'qa@example.test',reservation_id:id,token,full_name:'QA',phone:'555'}}:{}}}
 let mail
 const mailer={auth:{signInWithOtp:async request=>{mail=request;return {}}}}
 await sendSchoolParentRegistrationInvitation({caller,mailer,invitationId:id,siteUrl:'https://school.example'})
 const url=new URL(mail.options.emailRedirectTo);assert.equal(url.pathname,'/school-parent-activate');assert.equal(url.searchParams.get('token'),token)
 assert.equal(calls.at(-1)[1].p_sent,true);assert.equal(mail.options.data.registration_flow,'email_first_v1')
 mailer.auth.signInWithOtp=async()=>{throw new Error('provider failure')}
 await assert.rejects(sendSchoolParentRegistrationInvitation({caller,mailer,invitationId:id,siteUrl:'https://school.example'}),/发送失败/)
 assert.equal(calls.at(-1)[1].p_sent,false)
})

test('Production rollout queues only its own imported parent records without creating accounts or sending emails',async()=>{
 const db=new PGlite(),admin='00000000-0000-0000-0000-000000000001'
 try{
  await db.exec(`create role anon;create role authenticated;create role supabase_auth_admin;create schema auth;
   create function auth.uid() returns uuid language sql as $$select '${admin}'::uuid$$;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
   create table public.profiles(id uuid primary key,role text,full_name text,email text,phone text);
   create function is_admin() returns boolean language sql as $$select true$$;
   create function registration_password_required() returns boolean language sql as $$select true$$;
   create function hook_registration_policy(jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;
   insert into auth.users values('${admin}','school@example.test',now(),'{}');
   insert into profiles values('${admin}','admin','School','school@example.test','');
   create schema school_deployments;create table school_deployments.data_imports(batch text,imported_by uuid,source_data jsonb);`)
  const parents=Array.from({length:24},(_,i)=>({email:`parent${i}@example.test`,name:`Parent ${i}`,phone:''}))
  await db.query('insert into school_deployments.data_imports values($1,$2,$3)',['spring-2027-responses-20261211',admin,{parents}])
  await db.query('insert into school_deployments.data_imports values($1,$2,$3)',['unrelated-import',admin,{parents:[{email:'unrelated@example.test'}]}])
  await db.exec(await readFile(new URL('../supabase/migrations/20261212010000_school_parent_registration_invitations.sql',import.meta.url),'utf8'))
  const result=(await db.query('select count(*) n,count(sent_at) sent,sum(send_count) sends,count(delivery_token) tokens from school_parent_registration_invitations')).rows[0]
  assert.deepEqual(result,{n:24,sent:0,sends:0,tokens:0})
  assert.equal((await db.query('select count(*) n from auth.users')).rows[0].n,1)
 }finally{await db.close()}
})

test('Existing passwords are preserved during activation; new accounts must confirm a valid password and listings paginate',async()=>{
 const id='00000000-0000-0000-0000-000000000001',token='00000000-0000-0000-0000-000000000002';let required=false,writes=0,accepts=0
 const client={auth:{getUser:async()=>({data:{user:{id,email_confirmed_at:'2026-12-11'}}}),updateUser:async()=>{writes++;required=false;return {}}},rpc:async(name)=>{if(name==='school_parent_invitation_context')return {data:{password_required:required}};if(name==='registration_password_required')return {data:required};accepts++;return {}}}
 await acceptSchoolInvitation(client,{id,token,userId:id});assert.equal(writes,0);assert.equal(accepts,1)
 required=true;await assert.rejects(acceptSchoolInvitation(client,{id,token,userId:id,password:'long-password',confirmation:'different'}),/两次输入/);assert.equal(writes,0)
 await acceptSchoolInvitation(client,{id,token,userId:id,password:'long-password',confirmation:'long-password'});assert.equal(writes,1);assert.equal(accepts,2)
 await assert.rejects(schoolInvitationContext(client,{id:'wrong',token}),/邀请邮件/)
 const records=Array.from({length:24},(_,i)=>({email:`qa${i}@example.test`,state:i?'pending':'sent'}))
 assert.equal(schoolInvitationPage(records).rows.length,10);assert.equal(schoolInvitationPage(records,{page:2}).rows.length,4)
 assert.equal(schoolInvitationPage(records,{query:'qa23'}).total,1);assert.equal(schoolInvitationPage(records,{state:'sent'}).total,1)
})
