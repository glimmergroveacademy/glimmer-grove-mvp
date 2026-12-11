import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {childApplicationPage} from '../src/childApplicationList.js'

test('Permanent student numbers backfill oldest profiles including deleted ones; identity and term confirmations remain intact',async()=>{
 const db=new PGlite(),id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role;
    create table students(id uuid primary key default gen_random_uuid(),parent_id uuid,full_name text,grade text,created_at timestamptz not null default now(),deleted_at timestamptz);
    create function protect_student_deletion() returns trigger language plpgsql as $$begin if old.deleted_at is not null then raise exception 'deleted profile';end if;return new;end $$;
    create trigger protect_student_deletion before update on students for each row execute function protect_student_deletion();
    create table student_guardians(student_id uuid references students(id),parent_id uuid);
    create table student_term_reviews(student_id uuid references students(id),term_id uuid,profile_snapshot jsonb);
    insert into students(id,parent_id,full_name,grade,created_at,deleted_at) values
     ('${id(3)}','${id(20)}','Same Name','Grade 1','2026-02-01',null),
     ('${id(2)}','${id(20)}','Hidden','Grade 2','2026-01-01','2026-03-01'),
     ('${id(1)}','${id(20)}','Same Name','Grade 1','2026-01-01',null);
    insert into student_term_reviews values('${id(1)}','${id(100)}','{"name":"Same Name","grade":"Grade 1"}');
    insert into student_guardians values('${id(1)}','${id(21)}');
    grant usage on schema public to anon,authenticated,service_role;
    grant select,insert,update,delete on students to authenticated,service_role;`)
  await db.exec(`create table profile_audits(student_id uuid);create function audit_student() returns trigger language plpgsql security definer set search_path=public as $$begin insert into profile_audits values(new.id);return null;end $$;create constraint trigger audit_student after update on students deferrable initially deferred for each row execute function audit_student();`)
  const sql=await readFile(new URL('../supabase/migrations/20261211010000_permanent_student_numbers.sql',import.meta.url),'utf8');await db.exec(sql)
  assert.equal((await db.query('select count(*)::int n from profile_audits')).rows[0].n,3,'deferred audit events complete before schema constraints are finalized')
  const rows=(await db.query('select id,student_number from students order by id')).rows
  assert.deepEqual(rows.map(r=>r.student_number),['GGA-000001','GGA-000002','GGA-000003'])
  assert.deepEqual((await db.query('select profile_snapshot from student_term_reviews')).rows[0].profile_snapshot,{name:'Same Name',grade:'Grade 1'})
  await db.exec('set role authenticated')
  await db.query("update students set full_name='New Name',grade='Grade 2' where id=$1",[id(1)])
  assert.equal((await db.query('select student_number from students where id=$1',[id(1)])).rows[0].student_number,'GGA-000001')
  await assert.rejects(db.query("update students set student_number='GGA-999999' where id=$1",[id(1)]),/固定学号不能修改/)
  await assert.rejects(db.query('update students set student_number=null where id=$1',[id(1)]),/固定学号不能修改/)
  await assert.rejects(db.exec("insert into students(full_name,student_number) values('Forged','GGA-000001')"),/不能自行指定/)
  await assert.rejects(db.exec("select nextval('public.student_number_sequence')"),/permission denied/)
  const created=await Promise.all(Array.from({length:10},(_,n)=>db.query('insert into students(full_name,grade) values($1,$2) returning id,student_number',['New '+n,'Grade 1'])))
  const numbers=created.map(r=>r.rows[0].student_number);assert.equal(new Set(numbers).size,10);assert.equal(numbers[0],'GGA-000004')
  const last=created.at(-1).rows[0];await db.query('delete from students where id=$1',[last.id])
  const next=(await db.query("insert into students(full_name) values('After deletion') returning student_number")).rows[0].student_number
  assert.equal(next,'GGA-000014','deleting a record never makes its number available again')
  await db.exec('reset role')
  assert.equal((await db.query('select s.student_number from student_guardians g join students s on s.id=g.student_id')).rows[0].student_number,'GGA-000001','shared family access uses the same numbered record')
  // Once six digits are exhausted, expand rather than truncate or reuse.
  await db.exec("select setval('public.student_number_sequence',999999,true)")
  assert.equal((await db.query("insert into students(full_name) values('Millionth') returning student_number")).rows[0].student_number,'GGA-1000000')
 }finally{await db.close()}
})

test('Administrator can search an exact or partial student number without changing name search or pending filters',()=>{
 const groups=[{student:'Same Name',studentNumber:'GGA-000001',pendingCount:1},{student:'Same Name',studentNumber:'GGA-000002',pendingCount:0}]
 assert.equal(childApplicationPage(groups,{query:'gga-000001'}).items[0].studentNumber,'GGA-000001')
 assert.equal(childApplicationPage(groups,{query:'000002',pendingOnly:false}).items[0].studentNumber,'GGA-000002')
 assert.equal(childApplicationPage(groups,{query:'Same Name',pendingOnly:false}).total,2)
 assert.equal(childApplicationPage(groups,{query:'000002'}).total,0)
})
