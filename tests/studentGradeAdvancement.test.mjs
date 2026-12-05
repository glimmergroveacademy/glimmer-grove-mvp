import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

test('August 1 grade advancement follows school time, catches up once, graduates Grade 5, and rejects stale or unauthorized saves',async()=>{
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
    await db.exec(await sql('migrations/20261205050000_student_grade_advancement.sql'))
    assert.equal(await rpc('student_school_year',['2027-07-31']),2026)
    assert.equal(await rpc('student_school_year',['2027-08-01']),2027)
    assert.deepEqual((await db.query(`select student_school_year(timezone('America/Chicago','2027-08-01 04:59:59+00'::timestamptz)::date) before_midnight,student_school_year(timezone('America/Chicago','2027-08-01 05:00:00+00'::timestamptz)::date) after_midnight`)).rows[0],{before_midnight:2026,after_midnight:2027})
    const year=(await db.query(`select student_school_year(timezone('America/Chicago',now())::date) as year`)).rows[0].year
    await db.exec(`insert into auth.users values('${id(1)}','owner@example.test',now()),('${id(2)}','outsider@example.test',now());
      insert into profiles(id,role,full_name,email,phone) select id,'parent','Parent',email,'555' from auth.users;`)
    const grades=['PreK','Kindergarten','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','已毕业','Unknown','三年级']
    for(const [index,grade] of grades.entries()) await db.query(`insert into students(id,parent_id,full_name,grade,emergency_contacts) values($1,$2,$3,$4,$5)`,[id(index+10),id(1),'Child '+index,grade,JSON.stringify([{name:'Aunt',phone:'555',relationship:'Aunt'}])])
    const before=(await db.query('select * from students order by id')).rows
    assert.ok(before.every(child=>child.grade_school_year===year),'new records anchor to current school year')
    assert.equal(await rpc('advance_student_grades',[`${year+1}-07-31`]),0)
    assert.equal(await rpc('advance_student_grades',[`${year+1}-08-01`]),8)
    assert.equal(await rpc('advance_student_grades',[`${year+1}-08-01`]),0,'same date never advances twice')
    assert.equal(await rpc('advance_student_grades',[`${year+2}-07-31`]),0,'still same school year')
    let after=(await db.query('select * from students order by id')).rows
    assert.deepEqual(after.map(child=>child.grade),['Kindergarten','Grade 1','Grade 2','Grade 3','Grade 4','Grade 5','已毕业','已毕业','Unknown','Grade 4'])
    assert.deepEqual(after.map(child=>child.emergency_contacts),before.map(child=>child.emergency_contacts),'contacts remain unchanged')
    assert.equal(await rpc('advance_student_grades',[`${year+4}-08-01`]),7,'catch up missed school years, excluding graduates/unknown')
    after=(await db.query('select * from students order by id')).rows
    assert.equal(after[0].grade,'Grade 3');assert.equal(after[3].grade,'已毕业');assert.equal(after[8].grade,'Unknown')
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    await identity(1)
    await assert.rejects(()=>rpc('advance_student_grades',[`${year+10}-08-01`]),/permission denied/)
    await assert.rejects(()=>db.query('update students set grade_school_year=$1 where id=$2',[year+9,id(10)]),/不能自行修改/)
    await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({...after[0],grade:'PreK',expected_grade_school_year:year}),null]),/年级资料已更新/)
    await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({...after[0],grade:'PreK'}),null]),/年级资料已更新/)
    const saved=await rpc('save_my_student',[JSON.stringify({...after[0],expected_grade_school_year:after[0].grade_school_year,notes:'Updated notes'}),null])
    assert.equal(saved.grade,'Grade 3');assert.equal(saved.notes,'Updated notes');assert.equal(saved.grade_school_year,year+4)
    await assert.rejects(()=>rpc('save_my_student_contacts_base',[JSON.stringify(after[0]),null]),/permission denied/)
    await identity(2)
    await assert.rejects(()=>rpc('save_my_student',[JSON.stringify({...after[0],expected_grade_school_year:year+4}),null]),/不允许修改/)
    await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")
    // A manually corrected grade becomes the entered grade for the current year;
    // the next cron run must not immediately advance that correction again.
    await db.query('update students set grade_school_year=$1 where id=$2',[year-1,id(18)])
    await identity(1)
    await db.query('update students set grade=$1 where id=$2',['Grade 2',id(18)])
    assert.equal((await db.query('select grade_school_year from students where id=$1',[id(18)])).rows[0].grade_school_year,year)
    const newChild=await rpc('save_my_student',[JSON.stringify({full_name:'New Child',grade:'PreK',emergency_contacts:[{name:'Aunt',phone:'555',relationship:'Aunt'}]}),null])
    assert.equal(newChild.grade_school_year,year)
    await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)")
    assert.equal(await rpc('advance_student_grades',[`${year}-08-01`]),0,'new child and manual correction are already current')
    assert.equal((await db.query('select grade from students where id=$1',[newChild.id])).rows[0].grade,'PreK')
  } finally {await db.close()}
})
