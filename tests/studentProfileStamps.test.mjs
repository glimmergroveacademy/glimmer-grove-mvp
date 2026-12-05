import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {formatStudentStampTime,studentStampChanges,transportSchoolNames} from '../src/studentAudit.js'

test('Student stamp labels use school time and transport schools are named, deduplicated and never counted',()=>{
  assert.match(formatStudentStampTime('2027-08-01T05:00:00Z'),/00:00:00/)
  assert.match(formatStudentStampTime('2026-12-05T06:00:00Z'),/00:00:00/)
  assert.equal(formatStudentStampTime(null),'—');assert.equal(formatStudentStampTime('bad'),'—')
  assert.equal(studentStampChanges(['emergency_contact_name','emergency_contacts','pediatrician_phone']),'紧急联系人、儿医电话')
  assert.equal(transportSchoolNames([]),'未申请')
  assert.equal(transportSchoolNames([{schoolName:' Great Oaks '},{school_name:'Great Oaks'},{schoolName:'Cactus Ranch Elementary'}]),'Great Oaks、Cactus Ranch Elementary')
})

test('Admin-only stamps preserve each actor/time, coalesce internal save updates, retain every review and reflect stale confirmations',async()=>{
  const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async name=>(await readFile(new URL(`../supabase/${name}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
  const system=async()=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','',false)")}
  const identity=async n=>{await system();await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
  const term=id(50),child=id(10),health={pediatrician_name:'Clinic',pediatrician_phone:'555',allergies:'None',emergency_contacts:[{name:'Aunt',phone:'555',relationship:'Aunt'}]}
  const stamps=async studentId=>(await db.query('select * from student_profile_stamps where student_id=$1 order by id',[studentId])).rows
  const save=payload=>rpc('save_my_student',[JSON.stringify(payload),null])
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
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','shared@example.test',now()),('${id(3)}','viewer@example.test',now()),('${id(4)}','outsider@example.test',now()),('${id(5)}','admin@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,case when id='${id(5)}' then 'admin'::app_role else 'parent'::app_role end,case when id='${id(1)}' then 'Owner Original' when id='${id(2)}' then 'Shared Manager' else 'Account' end,email,'555' from auth.users;
      insert into terms(id,year,season,name,starts_on,ends_on,status) values('${term}',2026,'fall','Fall','2026-08-01','2026-12-31','active');
      insert into students(id,parent_id,full_name,grade,elementary_school,pediatrician_name,pediatrician_phone,allergies,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship) values('${child}','${id(1)}','Child','Grade 1','School','Clinic','555','None','Aunt','555','Aunt');
      insert into student_guardians(student_id,parent_id,granted_by) values('${child}','${id(2)}','${id(1)}'),('${child}','${id(3)}','${id(1)}');
      insert into parent_sharing_permissions(owner_id,recipient_email,permission) values('${id(1)}','shared@example.test','manage'),('${id(1)}','viewer@example.test','view');`)
    for(const name of ['20261205060000_required_student_health.sql','20261205061000_student_soft_deletion.sql','20261205070000_student_term_review.sql']) await db.exec(await sql(`migrations/${name}`))
    await identity(1);await rpc('confirm_student_term_review',[child,term]);await system()
    await db.exec(await sql('migrations/20261205080000_student_profile_stamps.sql'))
    await db.exec(await sql('migrations/20261205080000_student_profile_stamps.sql'))
    let events=await stamps(child);assert.equal(events.length,2,'baseline/import run once')
    assert.equal(events.find(x=>x.event_type==='baseline').actor_id,null,'historical updater is never invented')
    assert.equal(events.find(x=>x.event_type==='review_imported').actor_id,id(1))
    await identity(1);assert.deepEqual(await stamps(child),[],'parents cannot read another parent identity through audit table')
    await assert.rejects(()=>rpc('admin_student_review_overview'),/只有管理员/)
    const year=(await db.query('select grade_school_year from students where id=$1',[child])).rows[0].grade_school_year
    const payload={id:child,full_name:'Child',grade:'Grade 1',elementary_school:'School',expected_grade_school_year:year,...health,pediatrician_phone:'777',emergency_contacts:[...health.emergency_contacts,{name:'Uncle',phone:'888',relationship:'Uncle'}],review_term_id:term,confirm_term_review:true}
    await save(payload);await system();events=await stamps(child)
    let updates=events.filter(x=>x.event_type==='profile_updated');assert.equal(updates.length,1,'multiple internal updates make one save stamp')
    assert.equal(updates[0].before_snapshot.pediatrician_phone,'555');assert.equal(updates[0].after_snapshot.pediatrician_phone,'777');assert.equal(updates[0].after_snapshot.emergency_contacts.length,2)
    assert.equal(updates[0].actor_name,'Owner Original');assert.equal(updates[0].actor_id,id(1));assert.ok(updates[0].occurred_at)
    await identity(1);await save(payload);await system();events=await stamps(child)
    assert.equal(events.filter(x=>x.event_type==='profile_updated').length,1,'no-op save does not invent data changes')
    assert.equal(events.filter(x=>x.event_type==='term_reviewed').length,2,'every confirmation remains a separate stamp')
    await db.query('update profiles set full_name=$1 where id=$2',['Owner Renamed',id(1)])
    await identity(5);let overview=await rpc('admin_student_review_overview');let review=overview.reviews.find(x=>x.student_id===child)
    assert.equal(review.reviewer_name,'Owner Original','later name changes do not rewrite who confirmed at that time');assert.equal(review.is_current,true)
    await identity(2);await save({...payload,notes:'Shared parent update'});await system()
    assert.equal((await stamps(child)).filter(x=>x.event_type==='profile_updated').at(-1).actor_name,'Shared Manager')
    await db.query('update students set pediatrician_phone=$1 where id=$2',['999',child])
    await identity(5);overview=await rpc('admin_student_review_overview');review=overview.reviews.find(x=>x.student_id===child)
    assert.equal(review.is_current,false,'changed details show pending re-confirmation');assert.equal(review.reviewer_name,'Shared Manager')
    assert.equal(overview.latest_updates.find(x=>x.student_id===child).actor_name,'系统／后台任务')
    // A privileged administrator operation retains its verified admin identity.
    await db.exec('reset role');await db.query('update students set allergies=$1 where id=$2',['Peanuts',child]);assert.equal((await stamps(child)).filter(x=>x.event_type==='profile_updated').at(-1).actor_id,id(5))
    await identity(1)
    const fresh=await save({full_name:'New Child',grade:'PreK',elementary_school:'School',...health,review_term_id:term,confirm_term_review:true})
    await system();let freshEvents=await stamps(fresh.id)
    assert.equal(freshEvents.filter(x=>x.event_type==='profile_created').length,1);assert.equal(freshEvents.filter(x=>x.event_type==='profile_updated').length,0)
    assert.equal(freshEvents.find(x=>x.event_type==='profile_created').after_snapshot.pediatrician_name,'Clinic','new child stamp contains final populated profile')
    const count=freshEvents.length
    await identity(1);await assert.rejects(()=>save({full_name:'Bad Child',grade:'PreK',elementary_school:'School',...health,pediatrician_name:'',review_term_id:term,confirm_term_review:true}),/请填写儿医/)
    await system();assert.equal((await stamps(fresh.id)).length,count)
    await identity(1);await rpc('confirm_student_deletion',[fresh.id,'New Child']);await system()
    assert.equal((await stamps(fresh.id)).filter(x=>x.event_type==='profile_deleted').length,1)
    await db.exec(`begin;update students set notes='Combined update' where id='${child}';update students set pediatrician_phone='444' where id='${child}';commit;`)
    updates=(await stamps(child)).filter(x=>x.event_type==='profile_updated');assert.equal(updates.at(-1).after_snapshot.notes,'Combined update');assert.equal(updates.at(-1).after_snapshot.pediatrician_phone,'444')
    await rpc('advance_student_grades',[`${year+1}-08-01`]);updates=(await stamps(child)).filter(x=>x.event_type==='profile_updated');assert.ok(updates.at(-1).changed_fields.includes('grade'));assert.equal(updates.at(-1).actor_id,null)
    await assert.rejects(()=>db.query('update student_profile_stamps set actor_name=$1',['Forged']),/不可修改或删除/)
    await assert.rejects(()=>db.query('delete from student_profile_stamps'),/不可修改或删除/)
    for(const actor of [1,2,3,4]){await identity(actor);assert.deepEqual(await stamps(child),[]);await assert.rejects(()=>rpc('admin_student_review_overview'),/只有管理员/)}
  } finally {await db.close()}
})
