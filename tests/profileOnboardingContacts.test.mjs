import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {parentProfileVisitPending} from '../src/parentProfile.js'
import {mergeProfileEmergencyContacts,validateEmergencyContacts} from '../src/emergencyContacts.js'

test('First profile visit is distinct from completing basic details; optional family contacts merge without duplicates',()=>{
 assert.equal(parentProfileVisitPending({full_name:'Parent',phone:'555',email:'p@example.test'}),true)
 assert.equal(parentProfileVisitPending({parent_profile_viewed_at:'2026-12-10'}),false)
 assert.equal(parentProfileVisitPending(null),false)
 const a={name:'A',phone:'111',relationship:'Friend'},b={name:'B',phone:'222',relationship:'Aunt'}
 assert.deepEqual(validateEmergencyContacts([],{allowEmpty:true}),[])
 assert.throws(()=>validateEmergencyContacts([]),/至少一位/)
 assert.deepEqual(mergeProfileEmergencyContacts([a],[a,b]),[a,b])
 assert.throws(()=>mergeProfileEmergencyContacts([a,b,{name:'C',phone:'333',relationship:'Uncle'}],[{name:'D',phone:'444',relationship:'Friend'}]),/最多保存三位/)
})

test('Profile acknowledgement is own-account/idempotent; child and selected family contacts save atomically with limits',async()=>{
 const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 const a={name:'A',phone:'111',relationship:'Friend'},b={name:'B',phone:'222',relationship:'Aunt'},c={name:'C',phone:'333',relationship:'Uncle'},d={name:'D',phone:'444',relationship:'Friend'}
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
   create table profiles(id uuid primary key,emergency_contacts jsonb not null default '[]',updated_at timestamptz);
   create table students(id uuid primary key,parent_id uuid,full_name text,emergency_contacts jsonb,emergency_contact_name text,emergency_contact_phone text,emergency_contact_relationship text);
   insert into auth.users values('${id(1)}',now()),('${id(2)}',null);
   insert into profiles(id) values('${id(1)}'),('${id(2)}');
   grant usage on schema public,auth to anon,authenticated;`)
  const old=await readFile(new URL('../supabase/migrations/20261205040000_emergency_contacts.sql',import.meta.url),'utf8')
  const start=old.indexOf('create or replace function public.validate_emergency_contacts('),end=old.indexOf('create or replace function public.save_my_emergency_contacts(',start)
  await db.exec(old.slice(start,end))
  await db.exec(`create function public.save_my_student(p_student jsonb,p_shared_emails text[] default null) returns jsonb language plpgsql security definer set search_path=public as $$
    declare sid uuid:=coalesce(nullif(p_student->>'id','')::uuid,gen_random_uuid());v jsonb;
    begin
     if exists(select 1 from students where id=sid and parent_id<>auth.uid()) then raise exception 'Forbidden child';end if;
     if p_student->>'full_name'='Fail' then raise exception 'Child save failed';end if;
     v:=public.validate_emergency_contacts(p_student->'emergency_contacts');
     insert into students(id,parent_id,full_name,emergency_contacts) values(sid,auth.uid(),p_student->>'full_name',v)
       on conflict(id) do update set emergency_contacts=excluded.emergency_contacts;
     return jsonb_build_object('id',sid);
    end $$;`)
  const migration=await readFile(new URL('../supabase/migrations/20261210030000_parent_profile_onboarding_contacts.sql',import.meta.url),'utf8')
  await db.exec(migration);await db.exec(migration)
  await db.exec('create trigger guard_emergency_contacts_update before update of emergency_contacts on profiles for each row execute function guard_emergency_contacts_update();create trigger guard_emergency_contacts_update before update of emergency_contacts on students for each row execute function guard_emergency_contacts_update();')
  const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('set role authenticated')}
  const rpc=async(name,args=[])=>((await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result)
  await db.exec('set role anon');await assert.rejects(rpc('mark_my_parent_profile_viewed'),/permission denied/)
  await identity(2);await assert.rejects(rpc('mark_my_parent_profile_viewed'),/验证邮箱/)
  await identity(1);const first=await rpc('mark_my_parent_profile_viewed');assert.ok(first);assert.deepEqual(await rpc('mark_my_parent_profile_viewed'),first)
  assert.deepEqual(await rpc('save_my_emergency_contacts',[JSON.stringify([a])]),[a])
  const save=(name,contacts,additions=[],sid='')=>rpc('save_my_student_with_profile_contacts',[JSON.stringify({id:sid,full_name:name,emergency_contacts:contacts}),null,JSON.stringify(additions)])
  const child=await save('First',[a,b],[b,b]);
  await db.exec('reset role');assert.deepEqual((await db.query("select emergency_contacts from profiles where id=$1",[id(1)])).rows[0].emergency_contacts,[a,b])
  assert.equal((await db.query('select parent_profile_viewed_at from profiles where id=$1',[id(2)])).rows[0].parent_profile_viewed_at,null)
  await identity(1);await rpc('save_my_emergency_contacts',[JSON.stringify([a,b,c])])
  await assert.rejects(save('Overflow',[d],[d]),/最多保存三位/)
  await assert.rejects(save('Fail',[a],[a]),/Child save failed/)
  await assert.rejects(save('Wrong selection',[a],[b]),/只能保存本次/)
  await assert.rejects(save('Missing emergency',[],[]),/至少一位/)
  await rpc('save_my_emergency_contacts',['[]'])
  await db.exec('reset role');assert.deepEqual((await db.query('select emergency_contacts from profiles where id=$1',[id(1)])).rows[0].emergency_contacts,[])
  assert.deepEqual((await db.query('select emergency_contacts from students where id=$1',[child.id])).rows[0].emergency_contacts,[a,b])
  assert.equal((await db.query('select count(*)::int n from students')).rows[0].n,1)
  await identity(2);await assert.rejects(save('Other child',[a],[a],child.id),/Forbidden child/)
  await db.exec('reset role');assert.deepEqual((await db.query('select emergency_contacts from profiles where id=$1',[id(2)])).rows[0].emergency_contacts,[])
 }finally{await db.close()}
})
