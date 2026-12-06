import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { teacherDisplayName, teacherForCourse, teacherSenderDisplayName } from '../src/teacherNames.js'

const teacher = { id: 't1', profile_id: 'account1', full_name: 'Shiqian Shen', preferred_name: 'Mrs. Shen' }

test('Parent views use preferred name; admin and teacher views keep full name', () => {
  assert.equal(teacherDisplayName(teacher, 'parent'), 'Mrs. Shen')
  for (const role of ['admin', 'teacher']) assert.equal(teacherDisplayName(teacher, role), 'Shiqian Shen')
  assert.equal(teacherDisplayName({ ...teacher, preferred_name: '  Mrs. Shen  ' }, 'parent'), 'Mrs. Shen')
})

test('Missing preferred names fall back to full names, including legacy course names', () => {
  for (const preferred_name of ['', '  ', null, undefined]) assert.equal(teacherDisplayName({ ...teacher, preferred_name }, 'parent'), teacher.full_name)
  assert.equal(teacherDisplayName({full_name:'  Shiqian Shen  ',preferred_name:' '},'parent'),teacher.full_name)
  assert.equal(teacherDisplayName(undefined, 'parent', teacher.full_name), teacher.full_name)
  assert.equal(teacherDisplayName(undefined, 'parent'), '老师')
  assert.equal(teacherDisplayName({full_name:' ',preferred_name:null}, 'parent', '  '), '老师')
  assert.equal(teacherDisplayName(undefined, 'parent', 'TBD'), 'TBD')
  assert.equal(teacherDisplayName(undefined, 'admin', teacher.full_name), teacher.full_name)
})

test('Course IDs win over stale names; legacy name matches must be unique', () => {
  assert.equal(teacherForCourse([teacher], { teacherId: teacher.id, teacher: 'Old Name' }), teacher)
  assert.equal(teacherForCourse([teacher], { teacher: teacher.full_name }), teacher)
  assert.equal(teacherForCourse([teacher], { teacherId: 'missing', teacher: teacher.full_name }), undefined)
  assert.equal(teacherForCourse([teacher, { ...teacher, id: 't2' }], { teacher: teacher.full_name }), undefined)
})

test('Messages prefer the sender preferred name and fall back to the original sender name', () => {
  assert.equal(teacherSenderDisplayName([teacher], { senderId: 'account1', senderName: teacher.full_name }, 'parent'), 'Mrs. Shen')
  assert.equal(teacherSenderDisplayName([teacher], { senderName: teacher.full_name }, 'parent'), 'Mrs. Shen')
  assert.equal(teacherSenderDisplayName([teacher], { senderId: 'unknown', senderName: teacher.full_name }, 'parent'), teacher.full_name)
  assert.equal(teacherSenderDisplayName([{...teacher,preferred_name:''}], {senderId:'account1',senderName:'Old Name'}, 'parent'),teacher.full_name)
  assert.equal(teacherSenderDisplayName([teacher], { senderId: 'account1', senderName: 'Old Name' }, 'admin'), teacher.full_name)
})

test('Preferred name migration preserves existing teacher identity and can run twice', async () => {
  const db = new PGlite()
  try {
    await db.exec("create table public.teachers(id text primary key,full_name text,email text,profile_id text,active boolean); insert into public.teachers values('t1','Shiqian Shen','teacher@example.test','account1',true)")
    const migration = await readFile(new URL('../supabase/migrations/20261204020000_teacher_preferred_name.sql', import.meta.url), 'utf8')
    const before = (await db.query('select * from teachers')).rows[0]
    await db.exec(migration)
    assert.deepEqual((await db.query('select * from teachers')).rows[0], { ...before, preferred_name: '' })
    await db.query('update teachers set preferred_name=$1 where id=$2', ['Mrs. Shen', 't1'])
    await db.exec(migration)
    assert.deepEqual((await db.query('select * from teachers')).rows[0], { ...before, preferred_name: 'Mrs. Shen' })
  } finally { await db.close() }
})
