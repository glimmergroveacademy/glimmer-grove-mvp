import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {validateEmergencyContacts,emergencyContactsComplete,newChildEmergencyContacts,studentEmergencyContacts} from '../src/emergencyContacts.js'
import {parentProfileMissingFields,parentProfileNeedsCompletion} from '../src/parentProfile.js'

test('Emergency contacts require 1–3 complete rows, clone family defaults, and do not gate basic navigation',()=>{
  const contact={name:' Grandma ',phone:' +1 555 0100 ',relationship:' Grandparent '}
  assert.deepEqual(validateEmergencyContacts([contact]),[{name:'Grandma',phone:'+1 555 0100',relationship:'Grandparent'}])
  assert.equal(emergencyContactsComplete([contact]),true)
  for(const value of [null,[],[{}],[{...contact,phone:' '}],[{...contact,relationship:''}]]) assert.throws(()=>validateEmergencyContacts(value),/至少一位|姓名、电话和关系/)
  assert.throws(()=>validateEmergencyContacts(Array(4).fill(contact)),/最多填写三位/)
  const profile={full_name:'Parent',phone:'555',email:'parent@example.test',parent_profile_completed_at:null,emergency_contacts:[contact]}
  const defaults=newChildEmergencyContacts(profile);defaults[0].name='Child override';assert.equal(profile.emergency_contacts[0].name,' Grandma ')
  assert.deepEqual(studentEmergencyContacts({emergencyContact:'Aunt',emergencyPhone:'555',emergencyRelationship:'Aunt'}),[{name:'Aunt',phone:'555',relationship:'Aunt'}])
  assert.deepEqual(parentProfileMissingFields({full_name:'',phone:'',email:'parent@example.test'}),['姓名','电话'])
  assert.equal(parentProfileNeedsCompletion({...profile,emergency_contacts:[]}),false,'only name/phone/email unlock navigation')
})

test('Family contacts save independently; children snapshot defaults and permit scoped overrides without changing siblings or teacher identity',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const contacts=[{name:'Grandma',phone:'111',relationship:'Grandparent'},{name:'Grandpa',phone:'222',relationship:'Grandparent'}]
  const newDefaults=[...contacts,{name:'Aunt',phone:'333',relationship:'Aunt'}]
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      create function storage.foldername(text) returns text[] language sql immutable as $$select array[split_part($1,'/',1)]$$;
      alter table storage.objects enable row level security;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated')
    for(const name of ['20261031_registration_credit_stripe.sql','20261204030000_parent_profile.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql','20261205030000_invite_parent_without_children.sql','20261205040000_emergency_contacts.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(await sql('migrations/20261205040000_emergency_contacts.sql'))
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','shared@example.test',now()),('${id(3)}','other@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Parent',email,'555' from auth.users;
      insert into teachers(id,profile_id,full_name,email,phone) values('${id(10)}','${id(1)}','Teacher Full Name','owner@example.test','teacher-phone');
      insert into students(id,parent_id,full_name,grade,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship) values('${id(11)}','${id(1)}','Existing Child','Grade 1','Legacy Contact','999','Aunt');`)
    const originalTeacher=(await db.query('select * from teachers')).rows[0]
    const originalChild=(await db.query('select * from students')).rows[0]
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
    const saveContacts=value=>rpc('save_my_emergency_contacts',[JSON.stringify(value)])
    const save=(name,extra={})=>rpc('save_my_student',[JSON.stringify({full_name:name,grade:'Grade 1',...extra}),null])
    await identity(1)
    const basic=await rpc('update_my_parent_profile',['Parent Updated','666',null])
    assert.deepEqual(basic.emergency_contacts,[],'basic save does not require family contacts')
    assert.equal(parentProfileNeedsCompletion(basic),false)
    for(const invalid of [[],[{}],[{...contacts[0],phone:''}],Array(4).fill(contacts[0])]) await assert.rejects(saveContacts(invalid),/至少一位|姓名、电话和关系|最多填写三位/)
    assert.deepEqual(await saveContacts(contacts),contacts)
    assert.deepEqual((await db.query('select * from students where id=$1',[id(11)])).rows[0],originalChild,'family save never changes existing children')
    const first=await save('First New Child')
    assert.deepEqual(first.emergency_contacts,contacts);assert.equal(first.emergency_contact_name,'Grandma')
    await saveContacts(newDefaults)
    assert.deepEqual((await db.query('select emergency_contacts from students where id=$1',[first.id])).rows[0].emergency_contacts,contacts,'existing child keeps its snapshot')
    const second=await save('Second New Child')
    assert.deepEqual(second.emergency_contacts,newDefaults)
    const override=[{name:'Neighbor',phone:'444',relationship:'Friend'}]
    assert.deepEqual((await save('First New Child',{id:first.id,emergency_contacts:override})).emergency_contacts,override)
    assert.deepEqual((await db.query('select emergency_contacts from profiles where id=auth.uid()')).rows[0].emergency_contacts,newDefaults)
    assert.deepEqual((await db.query('select emergency_contacts from students where id=$1',[second.id])).rows[0].emergency_contacts,newDefaults)
    const legacy=await save('Existing Child',{id:id(11),emergency_contact_name:'Legacy Contact',emergency_contact_phone:'999',emergency_contact_relationship:'Aunt'})
    assert.deepEqual(legacy.emergency_contacts,[{name:'Legacy Contact',phone:'999',relationship:'Aunt'}])
    await assert.rejects(save('First New Child',{id:first.id,emergency_contacts:[]}),/至少一位/)
    await assert.rejects(db.exec("update profiles set emergency_contacts='[]' where id=auth.uid()"),/至少一位/)
    const invitation=await rpc('reserve_parent_invitation',['shared@example.test',[second.id],'manage']);await rpc('finish_parent_invitation',[invitation.id,true])
    await identity(2);await rpc('accept_parent_invitation',[invitation.id])
    assert.equal((await db.query('select emergency_contacts from profiles where id=$1',[id(1)])).rows.length,0,'family defaults stay private')
    await save('Second New Child',{id:second.id,emergency_contacts:override})
    assert.deepEqual((await db.query('select emergency_contacts from students where id=$1',[second.id])).rows[0].emergency_contacts,override)
    await saveContacts([{name:'Own Contact',phone:'777',relationship:'Family'}])
    await identity(1)
    assert.deepEqual((await db.query('select emergency_contacts from profiles where id=auth.uid()')).rows[0].emergency_contacts,newDefaults)
    await rpc('set_parent_sharing_permission',['shared@example.test','pay'])
    await identity(2);await assert.rejects(save('Second New Child',{id:second.id,emergency_contacts:contacts}),/权限不允许修改/)
    await assert.rejects(rpc('save_my_student_sharing_base',[JSON.stringify({id:second.id,full_name:'Bypass',grade:'Grade 1'}),null]),/permission denied/)
    await identity(3);assert.equal((await db.query('select * from students')).rows.length,0)
    await db.exec('reset role')
    assert.deepEqual((await db.query('select * from teachers')).rows[0],originalTeacher)
    assert.equal((await db.query('select count(*)::int n from applications')).rows[0].n,0)
    assert.equal((await db.query('select count(*)::int n from invoices')).rows[0].n,0)
    await db.exec('set role anon');await assert.rejects(saveContacts(contacts),/permission denied/)
  } finally {await db.close()}
})
