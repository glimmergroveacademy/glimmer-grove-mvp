import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Child health is required; only an owner child without registration or billing history can be deleted',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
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
    for(const name of ['20261031_registration_credit_stripe.sql','20261204030000_parent_profile.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql','20261205030000_invite_parent_without_children.sql','20261205040000_emergency_contacts.sql','20261205050000_student_grade_advancement.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','shared@example.test',now()),('${id(3)}','outsider@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Parent',email,'555' from auth.users;
      insert into terms(id,year,season,name,starts_on,ends_on) values('${id(50)}',2026,'fall','Fall','2026-08-01','2026-12-31');
      insert into courses(id,term_id,title,category) values('${id(51)}','${id(50)}','Chinese','中文');
      insert into students(id,parent_id,full_name,grade) values('${id(10)}','${id(1)}','Existing Child','Grade 1');
      insert into students(id,parent_id,full_name,grade) values('${id(11)}','${id(1)}','Legacy Child','PreK');
      insert into students(id,parent_id,full_name,grade) values('${id(12)}','${id(1)}','Other Legacy Child','PreK');
      insert into student_guardians(student_id,parent_id,granted_by) values('${id(10)}','${id(2)}','${id(1)}');
      insert into student_guardians(student_id,parent_id,granted_by) values('${id(11)}','${id(2)}','${id(1)}');
      insert into parent_sharing_permissions(owner_id,recipient_email,permission) values('${id(1)}','shared@example.test','manage');
      insert into applications(id,parent_id,student_id,term_id,status) values('${id(20)}','${id(1)}','${id(10)}','${id(50)}','enrolled');
      insert into application_course_choices(application_id,course_id) values('${id(20)}','${id(51)}');
      insert into enrollments(id,student_id,course_id,term_id,status) values('${id(21)}','${id(10)}','${id(51)}','${id(50)}','active');
      insert into invoices(id,parent_id,student_id,application_id,term_id,total_cents,status) values('${id(22)}','${id(1)}','${id(10)}','${id(20)}','${id(50)}',10000,'unpaid');`)
    for(const name of ['20261205060000_required_student_health.sql','20261205061000_student_soft_deletion.sql']) {await db.exec(await sql(`migrations/${name}`));await db.exec(await sql(`migrations/${name}`))}
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const health={pediatrician_name:' Clinic ',pediatrician_phone:' 5550100 ',allergies:' None ',emergency_contacts:[{name:'Aunt',phone:'555',relationship:'Aunt'}]}
    await identity(1)
    const year=(await db.query('select grade_school_year from students where id=$1',[id(10)])).rows[0].grade_school_year
    const payload={id:id(10),full_name:'Existing Child',grade:'Grade 1',expected_grade_school_year:year,...health}
    for(const key of ['pediatrician_name','pediatrician_phone','allergies']) await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({...payload,[key]:' '}),null]),/请填写/)
    let saved=await rpc('save_my_student',[JSON.stringify(payload),null]);assert.equal(saved.pediatrician_name,'Clinic');assert.equal(saved.pediatrician_phone,'5550100');assert.equal(saved.allergies,'None')
    await assert.rejects(()=>db.query('update students set allergies=$1 where id=$2',[' ',id(10)]),/请填写过敏/)
    assert.equal(await rpc('can_pay_invoice',[id(22)]),true)
    await identity(2);assert.equal(await rpc('can_edit_student',[id(10)]),true)
    await assert.rejects(()=>rpc('student_deletion_summary',[id(10)]),/只有建立档案/)
    await assert.rejects(()=>rpc('confirm_student_deletion',[id(10),'Existing Child']),/只有建立档案/)
    await identity(3);await assert.rejects(()=>rpc('student_deletion_summary',[id(10)]),/只有建立档案/)
    await identity(1)
    const summary=await rpc('student_deletion_summary',[id(10)]);assert.equal(summary.applicationCount,1);assert.equal(summary.enrollmentCount,1);assert.equal(summary.invoiceCount,1)
    await assert.rejects(()=>rpc('confirm_student_deletion',[id(10),'Wrong name']),/姓名不匹配/)
    await assert.rejects(()=>db.query('update students set deleted_at=now() where id=$1',[id(10)]),/确认删除/)
    assert.deepEqual((await db.query('delete from students where id=$1 returning id',[id(10)])).rows,[],'ordinary account has no physical-delete policy')
    await assert.rejects(()=>rpc('confirm_student_deletion',[id(10),'Existing Child']),/已有.*不能删除/)
    assert.equal(await rpc('can_edit_student',[id(10)]),true,'blocked deletion leaves existing registration child editable')
    assert.equal(await rpc('can_pay_invoice',[id(22)]),true,'blocked deletion leaves billing available')
    await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")
    const history=await db.query('select (select to_jsonb(a) from applications a limit 1) application,(select to_jsonb(e) from enrollments e limit 1) enrollment,(select to_jsonb(i) from invoices i limit 1) invoice')
    await identity(1);await rpc('confirm_student_deletion',[id(11),'Legacy Child'])
    saved=(await db.query('select * from students where id=$1',[id(11)])).rows[0];assert.ok(saved.deleted_at);assert.equal(saved.deleted_by,id(1))
    assert.equal(await rpc('can_edit_student',[id(11)]),false);assert.equal(await rpc('can_pay_invoice',[id(22)]),true)
    assert.equal((await db.query('select count(*)::integer count from invoices')).rows[0].count,1,'history remains visible')
    await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({...payload,id:id(11)}),null]),/不允许修改/)
    assert.deepEqual((await db.query('update students set deleted_at=null where id=$1 returning id',[id(11)])).rows,[],'RLS blocks edits to deleted child')
    await identity(2);assert.equal(await rpc('can_edit_student',[id(11)]),false)
    await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")
    assert.deepEqual((await db.query('select (select to_jsonb(a) from applications a limit 1) application,(select to_jsonb(e) from enrollments e limit 1) enrollment,(select to_jsonb(i) from invoices i limit 1) invoice')).rows,history.rows,'deletion preserves application/enrollment/billing rows byte for byte')
    await assert.rejects(()=>db.query('update students set deleted_at=null where id=$1',[id(11)]),/不可修改或恢复/)
    await assert.rejects(()=>db.query('delete from students where id=$1',[id(11)]),/历史记录必须保留/)
    await assert.rejects(()=>db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(1),id(11),id(50)]),/孩子档案已删除/)
    await assert.rejects(()=>db.query('insert into invoices(parent_id,student_id,item_key) values($1,$2,$3)',[id(1),id(11),'new']),/孩子档案已删除/)
    await assert.rejects(()=>db.query('insert into enrollments(student_id,course_id,term_id) values($1,$2,$3)',[id(11),id(51),id(50)]),/孩子档案已删除/)
    await assert.rejects(()=>db.query('insert into student_guardians(student_id,parent_id,granted_by) values($1,$2,$3)',[id(11),id(3),id(1)]),/孩子档案已删除/)
    assert.equal(await rpc('advance_student_grades',[`${year+1}-08-01`]),2,'legacy incomplete health does not block annual advancement')
    assert.equal((await db.query('select grade from students where id=$1',[id(11)])).rows[0].grade,'PreK','deleted child never advances again')
    await assert.rejects(()=>db.query('insert into students(parent_id,full_name,grade) values($1,$2,$3)',[id(1),'Incomplete Child','PreK']),/请填写儿医/)
    await identity(1)
    for(const key of ['pediatrician_name','pediatrician_phone','allergies']) await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({full_name:'New Child',grade:'PreK',...health,[key]:''}),null]),/请填写/)
    const child=await rpc('save_my_student',[JSON.stringify({full_name:'New Child',grade:'PreK',...health}),null]);assert.equal(child.pediatrician_name,'Clinic');assert.equal(child.deleted_at,null)
    const historyWriters=[
      studentId=>db.query('insert into applications(parent_id,student_id,term_id,status) values($1,$2,$3,$4)',[id(1),studentId,id(50),'withdrawn']),
      studentId=>db.query('insert into enrollments(student_id,course_id,term_id,status) values($1,$2,$3,$4)',[studentId,id(51),id(50),'inactive']),
      studentId=>db.query('insert into transport_requests(parent_id,student_id,school_name,service_type,status) values($1,$2,$3,$4,$5)',[id(1),studentId,'Test School','pickup','cancelled']),
      studentId=>db.query('insert into invoices(parent_id,student_id,total_cents,paid_cents,status) values($1,$2,1000,1000,$3)',[id(1),studentId,'paid'])
    ]
    for(const writeHistory of historyWriters){
      const current=await rpc('save_my_student',[JSON.stringify({full_name:'History Child',grade:'PreK',...health}),null])
      const empty=await rpc('student_deletion_summary',[current.id]);assert.equal(empty.applicationCount+empty.enrollmentCount+empty.transportCount+empty.invoiceCount,0)
      await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")
      await writeHistory(current.id)
      await identity(1)
      await assert.rejects(()=>rpc('confirm_student_deletion',[current.id,'History Child']),/已有.*不能删除/,'even a single historical or just-created association blocks deletion')
      assert.equal(await rpc('can_edit_student',[current.id]),true)
    }
    await assert.rejects(()=>rpc('save_my_student_grade_base',[JSON.stringify(payload),null]),/permission denied/)
  } finally {await db.close()}
})
