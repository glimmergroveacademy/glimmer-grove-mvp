import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('Term review requires complete health, is atomic per child/term, follows shared permissions and gates all new registrations',async()=>{
  const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
  const system=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','',false)")}
  const identity=async n=>{await system();await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
  const term=id(50),next=id(51),child=id(10),sibling=id(11)
  const health={pediatrician_name:' Clinic ',pediatrician_phone:' 5550100 ',allergies:' None ',emergency_contacts:[{name:'Aunt',phone:'555',relationship:'Aunt'}]}
  const save=payload=>rpc('save_my_student',[JSON.stringify(payload),null])
  const status=async(studentId,termId)=>Boolean((await rpc('my_student_term_review_status',[termId]))[`${studentId}:${termId}`])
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
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','shared@example.test',now()),('${id(3)}','viewer@example.test',now()),('${id(4)}','outsider@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Parent',email,'555' from auth.users;
      insert into terms(id,year,season,name,starts_on,ends_on,status) values('${term}',2026,'fall','Fall','2026-08-01','2026-12-31','active'),('${next}',2027,'spring','Spring','2027-01-01','2027-05-31','draft');
      insert into courses(id,term_id,title,category) values('${id(60)}','${term}','Fall Chinese','中文'),('${id(61)}','${next}','Spring Chinese','中文');
      insert into students(id,parent_id,full_name,grade,elementary_school,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship) values('${child}','${id(1)}','Existing Child','Grade 1','School','Aunt','555','Aunt'),('${sibling}','${id(1)}','Sibling Child','Grade 2','School','Aunt','555','Aunt');
      insert into student_guardians(student_id,parent_id,granted_by) values('${child}','${id(2)}','${id(1)}'),('${child}','${id(3)}','${id(1)}');
      insert into parent_sharing_permissions(owner_id,recipient_email,permission) values('${id(1)}','shared@example.test','manage'),('${id(1)}','viewer@example.test','view');`)
    for(const name of ['20261205060000_required_student_health.sql','20261205061000_student_soft_deletion.sql','20261205070000_student_term_review.sql']) await db.exec(await sql(`migrations/${name}`))
    await db.exec(await sql('migrations/20261205070000_student_term_review.sql'))
    await identity(1)
    const year=(await db.query('select grade_school_year from students where id=$1',[child])).rows[0].grade_school_year
    assert.equal(await status(child,term),false)
    await assert.rejects(()=>rpc('confirm_student_term_review',[child,term]),/请填写儿医/)
    const payload={id:child,full_name:'Existing Child',grade:'Grade 1',elementary_school:'School',expected_grade_school_year:year,...health,review_term_id:term,confirm_term_review:true}
    for(const key of ['pediatrician_name','pediatrician_phone','allergies']) await assert.rejects(()=>save({...payload,[key]:' '}),/请填写/)
    await assert.rejects(()=>db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(1),child,term]),/核对并保存/)
    await save(payload);assert.equal(await status(child,term),true);assert.equal(await status(sibling,term),false,'siblings review separately')
    await system();await db.exec(await sql('migrations/20261211010000_permanent_student_numbers.sql'));await identity(1)
    const fixedNumber=(await db.query('select student_number from students where id=$1',[child])).rows[0].student_number
    assert.match(fixedNumber,/^GGA-\d{6,}$/);assert.equal(await status(child,term),true,'assigning a fixed number preserves an existing valid term review')
    const app=(await db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3) returning id',[id(1),child,term])).rows[0].id
    await db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[app,id(60)])
    const fresh=await save({full_name:'New Child',grade:'PreK',elementary_school:'School',...health,review_term_id:term,confirm_term_review:true})
    assert.equal(await status(fresh.id,term),true,'new child save and snapshot review agree after normalization')
    assert.match((await db.query('select student_number from students where id=$1',[fresh.id])).rows[0].student_number,/^GGA-\d{6,}$/,'normal child registration allocates a permanent number')
    await assert.rejects(()=>db.query('update student_term_reviews set reviewed_at=now()'),/permission denied/)
    await assert.rejects(()=>rpc('student_review_snapshot',[child]),/permission denied/)
    await identity(3);await assert.rejects(()=>rpc('confirm_student_term_review',[child,term]),/权限/)
    await identity(4);assert.deepEqual(await rpc('my_student_term_review_status',[term]),{});await assert.rejects(()=>rpc('confirm_student_term_review',[child,term]),/权限/)
    await identity(2);await rpc('confirm_student_term_review',[child,term]);assert.equal(await status(child,term),true,'shared manager can confirm for both parents')
    await system();await db.query('insert into enrollments(student_id,course_id,term_id) values($1,$2,$3)',[child,id(60),term])
    await db.exec(`update terms set status='closed' where id='${term}';update terms set status='active' where id='${next}';`)
    await identity(1);assert.equal(await status(child,next),false,'term switch requires a new review')
    await assert.rejects(()=>db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3)',[id(1),child,next]),/核对并保存/)
    await assert.rejects(()=>save({...payload,notes:'Must rollback'}),/学期已切换/)
    assert.equal((await db.query('select notes from students where id=$1',[child])).rows[0].notes,'','stale-term save is fully atomic')
    const count=(await db.query('select count(*)::integer count from students')).rows[0].count
    await assert.rejects(()=>save({full_name:'No orphan',grade:'PreK',elementary_school:'School',...health,review_term_id:term,confirm_term_review:true}),/学期已切换/)
    assert.equal((await db.query('select count(*)::integer count from students')).rows[0].count,count,'failed confirmation creates no orphan child')
    await system()
    await assert.rejects(()=>db.query('insert into enrollments(student_id,course_id,term_id) values($1,$2,$3)',[child,id(61),next]),/核对并保存/)
    await assert.rejects(()=>db.query('insert into transport_requests(parent_id,student_id,school_name,service_type) values($1,$2,$3,$4)',[id(1),child,'School','pickup']),/核对并保存/)
    await identity(1);await save({...payload,review_term_id:next});assert.equal(await status(child,next),true)
    const newApp=(await db.query('insert into applications(parent_id,student_id,term_id) values($1,$2,$3) returning id',[id(1),child,next])).rows[0].id
    await db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[newApp,id(61)])
    await db.query('insert into transport_requests(parent_id,student_id,school_name,service_type) values($1,$2,$3,$4)',[id(1),child,'School','pickup'])
    await system();await db.query('update students set pediatrician_phone=$1 where id=$2',['5550200',child])
    await identity(1);assert.equal(await status(child,next),false,'changed medical details invalidate review')
    await assert.rejects(()=>db.query('insert into application_course_choices(application_id,course_id) values($1,$2)',[newApp,id(61)]),/核对并保存/)
    await system();await db.query("update applications set status='paid' where id=$1",[app]);assert.equal((await db.query('select count(*)::integer count from enrollments')).rows[0].count,1,'payment settlement and existing enrollments are preserved')
    await identity(2);await rpc('confirm_student_term_review',[child,next]);assert.equal(await status(child,next),true)
    await system();await rpc('advance_student_grades',[`${year+1}-08-01`])
    await identity(1);assert.equal(await status(child,next),false,'automatic grade change requires a fresh review')
    assert.equal((await db.query('select student_number from students where id=$1',[child])).rows[0].student_number,fixedNumber,'shared confirmation, a new term and annual grade advancement retain the same student number')
    await rpc('confirm_student_deletion',[fresh.id,'New Child']);assert.equal(await status(fresh.id,term),false,'archived child never has a valid review')
  } finally {await db.close()}
})
