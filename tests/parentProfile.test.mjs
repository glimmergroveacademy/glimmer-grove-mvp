import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { parentProfileValues, parentProfileNeedsCompletion, validateParentAvatar } from '../src/parentProfile.js'

test('Parent navigation requires only name, phone and email, not a confirmation timestamp', () => {
  assert.deepEqual(parentProfileValues(' Parent Name ',' +1 512 555 0100 '),{fullName:'Parent Name',phone:'+1 512 555 0100'})
  for(const value of ['', ' ',null,undefined]) {
    assert.throws(()=>parentProfileValues(value,'555-0100'),/家长姓名/)
    assert.throws(()=>parentProfileValues('Parent',value),/家长电话/)
  }
  assert.equal(parentProfileNeedsCompletion({full_name:'Teacher',phone:'555-0100'}),true)
  assert.equal(parentProfileNeedsCompletion({full_name:'Parent',phone:'555-0100',email:'parent@example.test',parent_profile_completed_at:'2026-12-04'}),false)
  assert.equal(parentProfileNeedsCompletion({full_name:'Parent',phone:'555-0100',email:'parent@example.test',parent_profile_completed_at:null}),false)
  assert.equal(parentProfileNeedsCompletion({full_name:'Parent',phone:'555-0100',email:''}),true)
  assert.equal(parentProfileNeedsCompletion({full_name:'Parent',phone:'',parent_profile_completed_at:'2026-12-04'}),true)
})

test('Avatar inputs accept common image formats and reject SVG and oversized files',()=>{
  for(const type of ['image/jpeg','image/png','image/webp'])assert.doesNotThrow(()=>validateParentAvatar({type,size:1024}))
  for(const type of ['image/svg+xml','text/html','application/pdf'])assert.throws(()=>validateParentAvatar({type,size:1024}),/JPG/)
  for(const size of [0,10*1024*1024+1])assert.throws(()=>validateParentAvatar({type:'image/jpeg',size}),/10 MB/)
})

test('Parent self-service preserves teacher identity and family history; avatars are private and owned',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  try {
    await db.exec(`create role anon;create role authenticated;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,unique(bucket_id,name));
      alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql immutable as $$select array[split_part($1,'/',1)]$$;`)
    await db.exec((await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;',''))
    await db.exec(await readFile(new URL('../supabase/migrations/20261204010300_teacher_invitations.sql',import.meta.url),'utf8'))
    const migration=await readFile(new URL('../supabase/migrations/20261204030000_parent_profile.sql',import.meta.url),'utf8')
    await db.exec(migration);await db.exec(migration)
    await db.exec('create policy legacy_broad_read on storage.objects for select using(true);create policy legacy_broad_upload on storage.objects for insert with check(true)')
    await db.exec(`insert into auth.users(id,email,email_confirmed_at) values
      ('${id(1)}','admin@example.test',now()),('${id(2)}','parent@example.test',now()),('${id(3)}','other@example.test',now()),('${id(4)}','unconfirmed@example.test',null),('${id(5)}','new@example.test',now());
      insert into profiles(id,role,full_name,email,phone) values('${id(1)}','admin','Admin','admin@example.test','111'),('${id(2)}','parent','Old Parent','stale@example.test','222'),('${id(3)}','teacher','Other Parent','other@example.test','333');
      insert into teachers(id,profile_id,full_name,email,phone) values('${id(11)}','${id(2)}','Teacher Full Name','parent@example.test','teacher-phone');
      insert into students(id,parent_id,full_name,grade) values('${id(21)}','${id(2)}','Child','Grade 1');
      insert into invoices(id,parent_id,student_id,total_cents,status) values('${id(31)}','${id(2)}','${id(21)}',50000,'unpaid');
      grant usage on schema public,auth,storage to authenticated,anon;
      grant select,insert,update on profiles to authenticated;
      grant select on teachers to authenticated;
      grant select,insert,delete on storage.objects to authenticated;`)
    const teacherBefore=(await db.query('select * from teachers')).rows[0]
    const otherBefore=(await db.query('select * from profiles where id=$1',[id(3)])).rows[0]
    const identity=async user=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[user]);await db.exec('set role authenticated')}
    const save=(name,phone,path=null)=>db.query('select update_my_parent_profile($1,$2,$3) as profile',[name,phone,path])
    await identity(id(2))
    const profile=(await save(' New Parent ',' 555-0199 ')).rows[0].profile
    assert.equal(profile.full_name,'New Parent');assert.equal(profile.phone,'555-0199');assert.equal(profile.email,'parent@example.test');assert.equal(profile.role,'parent');assert.ok(profile.parent_profile_completed_at)
    await db.exec('reset role')
    assert.deepEqual((await db.query('select * from profiles where id=$1',[id(3)])).rows[0],otherBefore)
    await identity(id(2))
    for(const value of ['', '  ',null]) {
      await assert.rejects(save(value,'555'),/家长姓名/)
      await assert.rejects(save('Parent',value),/家长电话/)
    }
    await assert.rejects(db.exec(`select update_my_parent_profile(p_full_name=>'Name',p_phone=>'555',p_user_id=>'${id(3)}')`),/does not exist/)
    const ownPath=`${id(2)}/${id(71)}.jpg`,otherPath=`${id(3)}/${id(72)}.jpg`
    await db.query("insert into storage.objects(bucket_id,name) values('parent-avatars',$1)",[ownPath])
    await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('parent-avatars',$1)",[otherPath]),/row-level security/)
    assert.equal((await save('Parent','555',ownPath)).rows[0].profile.avatar_path,ownPath)
    assert.equal((await save('Parent','555')).rows[0].profile.avatar_path,ownPath)
    for(const path of [otherPath,`${id(2)}/../${id(3)}/${id(72)}.jpg`,`${id(2)}/${id(73)}.jpg`])await assert.rejects(save('Parent','555',path),/头像无效/)
    assert.equal((await save('Parent','555','')).rows[0].profile.avatar_path,'')
    await identity(id(3))
    assert.equal((await db.query('select * from storage.objects')).rows.length,0)
    assert.equal((await db.query('delete from storage.objects returning id')).rows.length,0)
    const other=(await save('Other Parent Changed','444')).rows[0].profile
    assert.equal(other.id,id(3));assert.equal(other.role,'teacher')
    await identity(id(4));await assert.rejects(save('Unconfirmed','555'),/邮箱验证/)
    await identity(id(5));assert.equal((await save('New Parent','555')).rows[0].profile.role,'parent')
    await db.exec('reset role')
    assert.deepEqual((await db.query('select * from teachers')).rows[0],teacherBefore)
    assert.equal((await db.query('select count(*)::int as n from students')).rows[0].n,1)
    assert.equal((await db.query('select total_cents from invoices')).rows[0].total_cents,50000)
    assert.equal((await db.query('select full_name from profiles where id=$1',[id(2)])).rows[0].full_name,'Parent')
    const bucket=(await db.query("select * from storage.buckets where id='parent-avatars'")).rows[0]
    assert.equal(bucket.public,false);assert.equal(bucket.file_size_limit,2097152);assert.equal(bucket.allowed_mime_types.includes('image/svg+xml'),false)
    await db.exec('set role anon');await assert.rejects(save('Anonymous','555'),/permission denied/)
  } finally {await db.close()}
})
