import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { nextMondayISO, homeworkWeekISO, validateHomeworkFiles, validateHomeworkDetails } from '../src/homework.js'

test('Homework defaults to next Monday in Chicago, including Mondays, DST and year boundaries',()=>{
  for(const [now,expected] of [
    ['2026-12-05T18:00:00Z','2026-12-07'],['2026-12-07T05:59:00Z','2026-12-07'],
    ['2026-12-07T06:00:00Z','2026-12-14'],['2026-12-31T18:00:00Z','2027-01-04'],
    ['2026-06-08T03:00:00Z','2026-06-08'],['2026-06-08T05:00:00Z','2026-06-15'],
    ['2026-03-08T18:00:00Z','2026-03-09']
  ]) assert.equal(nextMondayISO(new Date(now)),expected,now)
  assert.equal(homeworkWeekISO(new Date('2026-12-05T18:00:00Z')),'2026-11-30')
  assert.deepEqual(validateHomeworkDetails(' 本周作业 ','2026-12-07'),{title:'本周作业',due:'2026-12-07'})
  for(const due of ['',null,'9/27 前完成','2026-02-30','2026-13-01']) assert.throws(()=>validateHomeworkDetails('作业',due),/有效的完成日期/)
  assert.throws(()=>validateHomeworkDetails('','2026-12-07'),/作业标题/)
})

test('Homework accepts common documents and media, with required files and strict size/count limits',()=>{
  const file={name:'作业.PDF',type:'application/pdf',size:10}
  assert.equal(validateHomeworkFiles([file])[0].extension,'pdf')
  assert.equal(validateHomeworkFiles([{name:'作业.docx',type:'',size:20}])[0].mimeType,'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  assert.throws(()=>validateHomeworkFiles([]),/上传作业文件/)
  assert.throws(()=>validateHomeworkFiles(Array(6).fill(file)),/最多上传 5/)
  for(const size of [0,20971521]) assert.throws(()=>validateHomeworkFiles([{...file,size}]),/20 MB/)
  for(const bad of [{name:'index.html',type:'text/html',size:10},{...file,type:'image/svg+xml'},{...file,name:'../work.pdf'}]) assert.throws(()=>validateHomeworkFiles([bad]),/不支持|无效/)
})

test('Private homework files persist atomically, require the assigned teacher, and follow enrollment and shared-parent revocation',async()=>{
  const db=new PGlite()
  const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
  const sql=async file=>(await readFile(new URL(`../supabase/${file}`,import.meta.url),'utf8')).replace('create extension if not exists pgcrypto;','')
  const path=(teacher,course,file,ext='pdf')=>`${id(teacher)}/${id(course)}/${id(file)}.${ext}`
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role;
      create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,metadata jsonb default '{}',unique(bucket_id,name));
      alter table storage.objects enable row level security;`)
    await db.exec(await sql('schema.sql'))
    await db.exec('grant usage on schema public,auth,storage to authenticated,anon;grant select,insert,update,delete on all tables in schema public to authenticated;grant select,insert,update,delete on storage.objects to authenticated,anon')
    for(const file of ['20261031_registration_credit_stripe.sql','20261204010000_course_deletion.sql','20261204040000_parent_invitations.sql','20261204050000_shared_children.sql','20261204060000_parent_permission_levels.sql','20261205010000_remove_shared_parent.sql','20261205020000_homework_file_uploads.sql']) await db.exec(await sql(`migrations/${file}`))
    await db.exec(await sql('migrations/20261205020000_homework_file_uploads.sql'))
    await db.exec(`create policy legacy_broad_storage on storage.objects for all using(true) with check(true);
      insert into storage.buckets(id,name,public) values('other','other',true);
      insert into storage.objects(bucket_id,name) values('other','public-example.txt');
      insert into auth.users values ('${id(1)}','teacher1@example.test',now()),('${id(2)}','teacher2@example.test',now()),('${id(3)}','parent@example.test',now()),('${id(4)}','shared@example.test',now()),('${id(5)}','other@example.test',now()),('${id(6)}','admin@example.test',now()),('${id(7)}','inactive@example.test',now());
      insert into profiles(id,role,full_name,email,phone,parent_profile_completed_at)
        select id,case when id='${id(6)}' then 'admin'::app_role when id in ('${id(1)}','${id(2)}','${id(7)}') then 'teacher'::app_role else 'parent'::app_role end,'User',email,'555',now() from auth.users;
      insert into teachers(id,profile_id,full_name,email,phone,active) values('${id(11)}','${id(1)}','Teacher One','teacher1@example.test','555',true),('${id(12)}','${id(2)}','Teacher Two','teacher2@example.test','555',true),('${id(17)}','${id(7)}','Inactive','inactive@example.test','555',false);
      insert into terms(id,name,year,season,status,starts_on,ends_on) values('${id(31)}','Fall',2026,'Fall','active','2026-08-01','2026-12-31');
      insert into courses(id,term_id,teacher_id,title,category,status) values
        ('${id(21)}','${id(31)}','${id(11)}','Math','数学','open'),('${id(22)}','${id(31)}','${id(12)}','Reading','阅读','open'),
        ('${id(23)}','${id(31)}','${id(11)}','Deleted','数学','open'),('${id(24)}','${id(31)}','${id(17)}','Inactive','数学','open'),('${id(25)}','${id(31)}','${id(11)}','Closed','中文','closed');
      insert into students(id,parent_id,full_name,grade) values('${id(41)}','${id(3)}','Child One','Grade 1'),('${id(42)}','${id(5)}','Child Two','Grade 2'),('${id(43)}','${id(3)}','Inactive Enrollment','Grade 3');
      insert into enrollments(id,student_id,course_id,term_id,status) values('${id(51)}','${id(41)}','${id(21)}','${id(31)}','active'),('${id(52)}','${id(42)}','${id(22)}','${id(31)}','active'),('${id(53)}','${id(43)}','${id(25)}','${id(31)}','inactive');`)
    const identity=async n=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role','authenticated',false)",[id(n)]);await db.exec('set role authenticated')}
    const rpc=async(name,args=[]) => (await db.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result
    const upload=async(filePath,size=10,mime='application/pdf')=>db.query("insert into storage.objects(bucket_id,name,metadata) values('teacher-homework',$1,$2)",[filePath,JSON.stringify({size,mimetype:mime})])
    const file=(teacher,course,num,ext='pdf',mime='application/pdf')=>({storage_path:path(teacher,course,num,ext),file_name:`作业-${num}.${ext}`,size_bytes:10,mime_type:mime})
    const publish=(course,files,title='本周作业',due='2026-12-07')=>rpc('publish_teacher_homework',[id(course),title,due,JSON.stringify(files)])
    const objectCount=async key=>(await db.query("select count(*)::int n from storage.objects where bucket_id='teacher-homework' and name=$1",[key])).rows[0].n
    await identity(6);await rpc('confirm_course_deletion',[id(23),'Deleted',0,0])
    await identity(1)
    assert.equal(await rpc('can_teach_homework_course',[id(21)]),true)
    assert.equal(await rpc('can_teach_homework_course',[id(22)]),false)
    await assert.rejects(upload(path(1,22,70)),/row-level security/)
    await assert.rejects(upload(path(1,21,70,'html')),/row-level security/)
    await assert.rejects(upload(`${id(1)}/../${id(70)}.pdf`),/row-level security/)
    await upload(path(1,21,71));await upload(path(1,21,72,'docx'),10,'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    assert.equal(await objectCount(path(1,21,71)),1)
    await assert.rejects(publish(21,[]),/1 至 5/)
    await assert.rejects(publish(21,[file(1,21,71),file(1,21,71)]),/重复/)
    await assert.rejects(publish(21,[file(1,21,99)]),/未上传成功/)
    await assert.rejects(publish(21,[{...file(1,21,71),size_bytes:20}]),/大小不匹配/)
    await assert.rejects(publish(21,[{...file(1,21,71),mime_type:'text/html'}]),/格式无效/)
    await assert.rejects(publish(21,[file(1,21,71)],'',null),/标题/)
    await assert.rejects(publish(21,[file(1,21,71)],'作业',null),/完成日期/)
    assert.equal((await db.query('select count(*)::int n from teacher_weekly_updates')).rows[0].n,0)
    const update=await publish(21,[file(1,21,71),file(1,21,72,'docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document')])
    const posted=(await db.query('select title,due_on::text,week_key from teacher_weekly_updates where id=$1',[update])).rows[0]
    assert.equal(posted.title,'本周作业');assert.equal(posted.due_on,'2026-12-07');assert.equal(posted.week_key,homeworkWeekISO())
    assert.equal((await db.query('select * from teacher_homework_files')).rows.length,2)
    assert.equal((await db.query("delete from storage.objects where bucket_id='teacher-homework' and name=$1 returning id",[path(1,21,71)])).rows.length,0,'published files cannot be deleted through storage')
    assert.equal((await db.query("update teacher_weekly_updates set homework='REST bypass' where id=$1 returning id",[update])).rows.length,0)
    await assert.rejects(db.query("insert into teacher_homework_files(update_id,storage_path,file_name) values($1,$2,'Fake')",[update,path(1,21,90)]),/row-level security/)
    await identity(2)
    assert.equal((await db.query('select * from teacher_weekly_updates')).rows.length,0)
    assert.equal(await objectCount(path(1,21,71)),0)
    await assert.rejects(upload(path(1,21,90)),/row-level security/)
    await assert.rejects(publish(21,[file(1,21,71)]),/自己负责/)
    await upload(path(2,22,73));await publish(22,[file(2,22,73)])
    await identity(7);await assert.rejects(upload(path(7,24,74)),/row-level security/);await assert.rejects(publish(24,[file(7,24,74)]),/自己负责/)
    await identity(1)
    await assert.rejects(publish(23,[file(1,23,75)]),/已删除/)
    await upload(path(1,25,76));await publish(25,[file(1,25,76)])
    await upload(path(1,21,77))
    assert.equal((await db.query("delete from storage.objects where name=$1 returning id",[path(1,21,77)])).rows.length,1,'unreferenced uploads can be cleaned')
    await identity(3)
    assert.equal((await db.query('select * from teacher_weekly_updates')).rows.length,1)
    assert.equal((await db.query('select * from teacher_homework_files')).rows.length,2)
    assert.equal(await objectCount(path(1,21,71)),1)
    assert.equal(await objectCount(path(1,25,76)),0,'inactive enrollment cannot read')
    assert.equal(await objectCount(path(2,22,73)),0)
    await assert.rejects(publish(21,[file(1,21,71)]),/自己负责/)
    const invitation=await rpc('reserve_parent_invitation',['shared@example.test',[id(41)],'view']);await rpc('finish_parent_invitation',[invitation.id,true])
    await identity(4);await rpc('accept_parent_invitation',[invitation.id]);assert.equal(await objectCount(path(1,21,71)),1,'view-only shared parent can download')
    await identity(5);assert.equal(await objectCount(path(1,21,71)),0);assert.equal(await objectCount(path(2,22,73)),1)
    // Replacing this week's upload is atomic and preserves prior-week records.
    await identity(1);await upload(path(1,21,78));assert.equal(await publish(21,[file(1,21,78)],'更新作业','2026-12-14'),update)
    assert.equal(await objectCount(path(1,21,71)),0)
    assert.equal(await objectCount(path(1,21,78)),1)
    await identity(3)
    assert.equal((await db.query('select * from teacher_homework_files')).rows.length,1)
    assert.equal((await db.query('select due_on::text from teacher_weekly_updates where id=$1',[update])).rows[0].due_on,'2026-12-14')
    await rpc('remove_shared_parent',['shared@example.test'])
    await identity(4)
    assert.equal((await db.query('select * from teacher_weekly_updates')).rows.length,0)
    assert.equal((await db.query('select * from teacher_homework_files')).rows.length,0)
    assert.equal(await objectCount(path(1,21,78)),0,'known object path cannot bypass removal')
    await identity(6)
    assert.equal((await db.query('select * from teacher_weekly_updates')).rows.length,3)
    assert.equal((await db.query('select * from teacher_homework_files')).rows.length,5)
    await db.exec('reset role')
    const bucket=(await db.query("select * from storage.buckets where id='teacher-homework'")).rows[0]
    assert.equal(bucket.public,false);assert.equal(bucket.file_size_limit,20971520)
    await db.exec("reset role;select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claim.role','anon',false);set role anon")
    assert.equal((await db.query("select * from storage.objects where bucket_id='teacher-homework'")).rows.length,0)
    assert.equal((await db.query("select * from storage.objects where bucket_id='other'")).rows.length,1,'other bucket policies stay unchanged')
    await assert.rejects(publish(21,[file(1,21,78)]),/permission denied/)
  } finally {await db.close()}
})
