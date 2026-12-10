import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {requestParentRegistration,registrationPasswordRequired,registrationCompletionContext,completeParentRegistration} from '../src/registrationCompletion.js'

test('OTP random passwords do not complete registration; only a verified password change clears the pending step',async()=>{
 const db=new PGlite()
 const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz,encrypted_password text,raw_app_meta_data jsonb,raw_user_meta_data jsonb);
   create table auth.identities(user_id uuid,provider text);
   grant usage on schema public,auth to authenticated;`)
  const sql=await readFile(new URL('../supabase/migrations/20261210020000_registration_password_completion.sql',import.meta.url),'utf8')
  await db.exec(sql);await db.exec(sql)
  await db.exec(`insert into auth.users values('${id(1)}',null,'internal-random-hash','{"provider":"email"}','{"registration_flow":"email_first_v1"}'),('${id(2)}',now(),'existing-password','{"provider":"email"}','{}'),('${id(3)}',now(),'internal-google-hash','{"provider":"google"}','{"registration_flow":"email_first_v1"}');
    insert into auth.identities values('${id(1)}','email'),('${id(2)}','email'),('${id(3)}','google');`)
  const needs=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('set role authenticated');return (await db.query('select registration_password_required() required')).rows[0].required}
  assert.equal(await needs(1),false)
  await db.exec(`reset role;update auth.users set email_confirmed_at=now() where id='${id(1)}'`)
  assert.equal(await needs(1),true)
  await assert.rejects(db.query('update registration_password_setup set completed_at=now()'),/permission denied/)
  await db.exec(`reset role;update auth.users set raw_user_meta_data='{"password_complete":true}' where id='${id(1)}'`)
  assert.equal(await needs(1),true)
  await db.exec(`reset role;update auth.users set encrypted_password='chosen-password-hash' where id='${id(1)}'`)
  assert.equal(await needs(1),false)
  assert.equal(await needs(2),false);assert.equal(await needs(3),false)
  await db.exec(`reset role;delete from auth.users where id='${id(1)}'`)
  assert.equal((await db.query('select count(*)::int n from registration_password_setup')).rows[0].n,0)
 }finally{await db.close()}
})

test('Email-first signup sends contact data and verification redirect without accepting or saving a password',async()=>{
 const calls=[]
 const client={auth:{signInWithOtp:async input=>{calls.push(input);return {}}}}
 const values={email:'parent@example.test',fullName:' Parent Name ',phone:' 5550100 ',siteUrl:'https://school.example.test',password:'ignored-password'}
 assert.deepEqual(await requestParentRegistration(client,values),{user:null,session:null})
 assert.deepEqual(calls,[{email:'parent@example.test',options:{shouldCreateUser:true,emailRedirectTo:'https://school.example.test/complete-registration',data:{full_name:'Parent Name',phone:'5550100',role:'parent',registration_flow:'email_first_v1'}}}])
 await assert.rejects(requestParentRegistration(client,{...values,phone:' '}),/家长电话/)
 assert.equal(calls.length,1)
 const failure={auth:{signInWithOtp:async()=>({error:new Error('注册暂未开放')})}}
 await assert.rejects(requestParentRegistration(failure,values),/注册暂未开放/)
})

test('Password setup rejects mismatches, expired verification, switched accounts and existing passwords before any update',async()=>{
 const writes=[]
 let user={id:'new',email:'parent@example.test',email_confirmed_at:'2026-12-10'}
 let required=true,providerError=null
 const client={auth:{getUser:async()=>({data:{user},error:providerError}),updateUser:async values=>{writes.push(values);return {}}},rpc:async()=>({data:required})}
 const valid={password:'New-password-123',confirmation:'New-password-123',userId:'new'}
 await assert.rejects(completeParentRegistration(client,{...valid,confirmation:'different-password'}),/两次输入/)
 await assert.rejects(completeParentRegistration(client,{...valid,password:'short',confirmation:'short'}),/8 位/)
 user.email_confirmed_at=null
 await assert.rejects(completeParentRegistration(client,valid),/验证链接/)
 user.email_confirmed_at='2026-12-10';providerError=new Error('Expired token')
 await assert.rejects(registrationCompletionContext(client),/验证链接/)
 providerError=null;user.id='other'
 await assert.rejects(completeParentRegistration(client,valid),/账号已变化/)
 user.id='new';required=false
 await assert.rejects(completeParentRegistration(client,valid),/原有密码不会更改/)
 assert.equal(writes.length,0)
 required=true
 await completeParentRegistration(client,valid)
 assert.deepEqual(writes,[{password:valid.password}])
 const broken={rpc:async()=>({error:new Error('offline')})}
 await assert.rejects(registrationPasswordRequired(broken),/暂时无法确认/)
})

test('Only the verified caller can query password completion; Google and existing passwords remain exempt',async()=>{
 const db=new PGlite()
 const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz,encrypted_password text,raw_user_meta_data jsonb);
   create table auth.identities(user_id uuid,provider text);
   insert into auth.users values('${id(1)}',now(),null,'{"password_complete":true}'),('${id(2)}',now(),'existing-hash','{}'),('${id(3)}',now(),'','{}'),('${id(4)}',null,'','{}');
   insert into auth.identities values('${id(1)}','email'),('${id(2)}','email'),('${id(3)}','google'),('${id(4)}','email');
   grant usage on schema public,auth to anon,authenticated;`)
  const migration=await readFile(new URL('../supabase/migrations/20261210010000_email_first_registration.sql',import.meta.url),'utf8')
  await db.exec(migration);await db.exec(migration)
  const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('set role authenticated')}
  const needs=async()=>((await db.query('select registration_password_required() result')).rows[0].result)
  await db.exec('set role anon');await assert.rejects(needs(),/permission denied/)
  for(const [n,expected] of [[1,true],[2,false],[3,false],[4,false],[5,false]]){await identity(n);assert.equal(await needs(),expected)}
  await identity(1);await assert.rejects(db.query('select encrypted_password from auth.users'),/permission denied/)
  await db.exec(`reset role;update auth.users set encrypted_password='new-hash' where id='${id(1)}'`)
  await identity(1);assert.equal(await needs(),false)
 }finally{await db.close()}
})
