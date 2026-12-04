import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Course deletion enforces admin, exact name and current counts while preserving history', async (t) => {
  const db = new PGlite()
  const id = (number) => `00000000-0000-0000-0000-${String(number).padStart(12, '0')}`
  const admin = id(1), parent = id(2), course = id(11), term = id(31)
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role',true) $$;`)
    const schema = await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8')
    await db.exec(schema.replace('create extension if not exists pgcrypto;', ''))
    const migration = await readFile(new URL('../supabase/migrations/20261204010000_course_deletion.sql', import.meta.url), 'utf8')
    await db.exec(migration)
    await db.exec(migration)
    await db.exec(`grant usage on schema public,auth to authenticated,anon;
      insert into auth.users values('${admin}'),('${parent}'),('${id(3)}');
      insert into profiles(id,role,full_name) values('${admin}','admin','Admin'),('${parent}','parent','Parent'),('${id(3)}','teacher','Teacher');
      insert into terms(id,name,year,season,starts_on,ends_on) values('${term}','Test Term',2027,'Spring','2027-01-01','2027-05-31');
      insert into courses(id,term_id,title,category) values('${course}','${term}','音乐课 · Grade 2','音乐'),('${id(12)}','${term}','Other','中文');
      insert into students(id,parent_id,full_name,grade) values ${[21,22,23,24].map((n) => `('${id(n)}','${parent}','Child ${n}','Grade 2')`).join(',')};
      insert into applications(id,parent_id,student_id,term_id,status) values
        ('${id(41)}','${parent}','${id(21)}','${term}','enrolled'),
        ('${id(42)}','${parent}','${id(22)}','${term}','submitted'),
        ('${id(43)}','${parent}','${id(23)}','${term}','withdrawn'),
        ('${id(44)}','${parent}','${id(24)}','${term}','submitted');
      insert into application_course_choices(application_id,course_id) values
        ('${id(41)}','${course}'),('${id(42)}','${course}'),('${id(43)}','${course}');
      insert into enrollments(id,application_id,student_id,course_id,term_id,status) values
        ('${id(51)}','${id(41)}','${id(21)}','${course}','${term}','active'),
        ('${id(52)}','${id(42)}','${id(22)}','${course}','${term}','inactive');
      insert into invoices(id,parent_id,student_id,application_id,enrollment_id,total_cents,paid_cents,status)
        values('${id(61)}','${parent}','${id(21)}','${id(41)}','${id(51)}',10000,10000,'paid');
      insert into payments(invoice_id,provider,amount_cents) values('${id(61)}','manual',10000);
      insert into course_messages(course_id,sender_id,sender_role,body) values('${course}','${admin}','admin','Historical message');
      insert into teachers(id,profile_id,full_name,phone,email) values('${id(90)}','${id(3)}','Teacher','555-0100','teacher@example.test');
      insert into teaching_classes(id,term_id,course_id,teacher_id,title) values('${id(91)}','${term}','${course}','${id(90)}','Class');
      insert into teacher_weekly_updates(id,teaching_class_id,teacher_id,week_key) values('${id(92)}','${id(91)}','${id(90)}','2027-01-01');`)
    const identity = async (user, role = 'authenticated') => {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user])
      await db.exec(`set role ${role}`)
    }
    const summary = async () => (await db.query('select course_deletion_summary($1) as summary', [course])).rows[0].summary
    const remove = (counts, title = counts.title) => db.query('select confirm_course_deletion($1,$2,$3,$4)', [course, title, counts.enrolledCount, counts.applicantCount])
    await t.test('Non-admin and anonymous callers cannot inspect counts or delete', async () => {
      await identity(parent)
      await assert.rejects(summary(), /只有管理员/)
      await assert.rejects(remove({ title: '音乐课 · Grade 2', enrolledCount: 1, applicantCount: 3 }), /只有管理员/)
      await identity('', 'anon')
      await assert.rejects(summary(), /permission denied/)
    })
    await identity(admin)
    const first = await summary()
    await t.test('Counts include distinct applicants and only active enrollments', () => {
      assert.deepEqual(first, { id: course, title: '音乐课 · Grade 2', enrolledCount: 1, applicantCount: 3 })
    })
    await t.test('Wrong, blank and almost-matching names are rejected', async () => {
      for (const title of ['', null, '音乐课', '音乐课 · Grade 2 ', '音乐课 · grade 2']) await assert.rejects(remove(first, title), /名称不匹配/)
    })
    await db.exec('reset role')
    await db.query("update enrollments set status='active' where id=$1", [id(52)])
    await identity(admin)
    await t.test('Changed enrollment and application counts require a fresh confirmation', async () => {
      await assert.rejects(remove(first), /报名人数已变化/)
      const second = await summary()
      await db.exec('reset role')
      await db.query('insert into application_course_choices(application_id,course_id) values($1,$2)', [id(44), course])
      await identity(admin)
      await assert.rejects(remove(second), /报名人数已变化/)
    })
    await db.exec('reset role')
    await t.test('A live card checkout must be cancelled before deletion', async () => {
      await db.query("update invoices set stripe_checkout_session_id='cs_active',status='partial' where id=$1", [id(61)])
      await assert.rejects(remove(await summary()), /请先取消结账/)
      await db.query("update invoices set stripe_checkout_session_id=null,status='paid' where id=$1", [id(61)])
    })
    const historyTables = ['applications', 'application_course_choices', 'enrollments', 'invoices', 'payments', 'course_messages']
    const before = {}
    for (const table of historyTables) before[table] = (await db.query(`select * from ${table} order by id`)).rows
    await identity(admin)
    const latest = await summary()
    await remove(latest)
    await t.test('Confirmed deletion removes availability without changing application or financial records', async () => {
      await db.exec('reset role')
      const row = (await db.query('select status,deleted_at from courses where id=$1', [course])).rows[0]
      assert.equal(row.status, 'deleted')
      assert.ok(row.deleted_at)
      for (const table of historyTables) assert.deepEqual((await db.query(`select * from ${table} order by id`)).rows, before[table], table)
    })
    await t.test('Parent and teacher stale writes and new payment sessions are blocked', async () => {
      await identity(parent)
      await db.exec('reset role')
      for (const sql of [
        `update course_messages set body='Changed' where course_id='${course}'`,
        `delete from course_messages where course_id='${course}'`,
        `update applications set status='withdrawn' where id='${id(41)}'`,
        `delete from application_course_choices where course_id='${course}'`,
        `update enrollments set status='inactive' where id='${id(51)}'`,
        `update invoices set total_cents=20000 where id='${id(61)}'`,
        `insert into payments(invoice_id,provider,amount_cents) values('${id(61)}','manual',100)`
      ]) await assert.rejects(db.exec(sql), /课程已标记为已删除/)
      await identity(id(3))
      await db.exec('reset role')
      for (const sql of [
        `update teacher_weekly_updates set homework='Changed' where id='${id(92)}'`,
        `update teaching_classes set title='Changed' where id='${id(91)}'`,
        `insert into teaching_class_students(class_id,student_id) values('${id(91)}','${id(21)}')`,
        `insert into teacher_homework_files(update_id,storage_path,file_name) values('${id(92)}','test.pdf','test.pdf')`,
        `insert into course_messages(course_id,sender_id,sender_role,body) values('${course}','${id(3)}','teacher','New message')`
      ]) await assert.rejects(db.exec(sql), /课程已标记为已删除/)
      await identity(admin)
      await db.exec('reset role')
      await assert.rejects(db.query("update invoices set stripe_checkout_session_id='pending:new' where id=$1", [id(61)]), /课程已标记为已删除/)
    })
    await t.test('Deleted courses cannot be edited, restored, physically purged or enrolled again', async () => {
      await assert.rejects(db.query("update courses set title='Changed' where id=$1", [course]), /不可修改或恢复/)
      await assert.rejects(db.query("update courses set deleted_at=null,status='open' where id=$1", [course]), /不可修改或恢复/)
      await assert.rejects(db.query('delete from courses where id=$1', [course]), /历史记录必须保留/)
      await assert.rejects(db.query('insert into enrollments(student_id,course_id,term_id) values($1,$2,$3)', [id(24), course, term]), /课程已删除/)
      await assert.rejects(db.query('insert into application_course_choices(application_id,course_id) values($1,$2)', [id(44), course]), /课程已删除/)
      await assert.rejects(db.query('update courses set deleted_at=now() where id=$1', [id(12)]), /名称确认流程/)
      await identity(admin)
      await assert.rejects(remove(latest), /不存在或已删除/)
      await db.exec('reset role')
      await db.exec(migration)
      assert.ok((await db.query('select deleted_at from courses where id=$1', [course])).rows[0].deleted_at)
    })
  } finally { await db.close() }
})

