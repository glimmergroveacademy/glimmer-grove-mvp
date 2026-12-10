import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Retrying one student save returns the same child, isolates callers and rejects changed payloads or revoked access',async()=>{
 const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   create table profiles(id uuid primary key);insert into profiles values('${id(1)}'),('${id(2)}');
   create table students(id uuid primary key,parent_id uuid,full_name text,deleted_at timestamptz);
   create function can_edit_student(sid uuid) returns boolean language sql security definer set search_path=public as $$select exists(select 1 from students where id=sid and parent_id=auth.uid() and deleted_at is null)$$;
   create function save_my_student_with_profile_contacts(p_student jsonb,p_shared_emails text[],p_profile_contacts jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
    declare s public.students;begin
     if p_student->>'full_name'='Fail' then raise exception 'Validation failed';end if;
     if nullif(p_student->>'id','') is null then insert into students(id,parent_id,full_name) values(gen_random_uuid(),auth.uid(),p_student->>'full_name') returning * into s;
     else update students set full_name=p_student->>'full_name' where id=(p_student->>'id')::uuid and parent_id=auth.uid() returning * into s;end if;
     return to_jsonb(s);
    end $$;
   grant usage on schema public,auth to anon,authenticated;`)
  const sql=await readFile(new URL('../supabase/migrations/20261210040000_idempotent_student_save.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql)
  const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);await db.exec('set role authenticated')}
  const save=async(key,payload)=>((await db.query('select save_my_student_request($1,$2,null,$3) result',[id(key),JSON.stringify(payload),'[]'])).rows[0].result)
  await db.exec('set role anon');await assert.rejects(save(10,{full_name:'Child'}),/permission denied/)
  await identity(1);const first=await save(10,{full_name:'Child'});const again=await save(10,{full_name:'Child'});assert.equal(again.id,first.id)
  await assert.rejects(save(10,{full_name:'Different'}),/已经保存/)
  await assert.rejects(save(11,{full_name:'Fail'}),/Validation failed/)
  const edit={id:first.id,full_name:'Updated'};await save(12,edit);await save(12,edit)
  await assert.rejects(db.query('select result from student_save_requests'),/permission denied/)
  await identity(2);const other=await save(10,{full_name:'Child'});assert.notEqual(other.id,first.id)
  await db.exec('reset role');assert.equal((await db.query('select count(*)::int n from students')).rows[0].n,2)
  assert.equal((await db.query('select count(*)::int n from student_save_requests')).rows[0].n,3)
  await db.query('update students set deleted_at=now() where id=$1',[first.id]);await identity(1);await assert.rejects(save(10,{full_name:'Child'}),/权限/)
  await db.exec('reset role');await db.query('delete from students where id=$1',[first.id]);assert.equal((await db.query('select count(*)::int n from student_save_requests')).rows[0].n,1)
 }finally{await db.close()}
})
