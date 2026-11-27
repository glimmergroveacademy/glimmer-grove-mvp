import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { coursePricing, parseTuition, courseTuitionCents } from '../src/coursePricing.js'

test('Semester tuition is required and blank monthly tuition stays absent', () => {
  assert.deepEqual(parseTuition('800', ''), { semester: 800, monthly: null })
  assert.deepEqual(parseTuition('0', '0'), { semester: 0, monthly: 0 })
  for (const value of ['', ' ', null, undefined]) assert.throws(() => parseTuition(value, '100'), /请填写/)
  for (const value of ['-1', 'NaN', 'Infinity', '1.005', '21474836.48']) {
    assert.throws(() => parseTuition(value, ''), /金额/)
    assert.throws(() => parseTuition('800', value), /金额/)
  }
})

test('Explicit semester and monthly prices are independent of category and term length', () => {
  const course = { category: '数学', semester_tuition_cents: 80000, monthly_tuition_cents: 20000 }
  assert.deepEqual(coursePricing(course), { semester: 800, monthly: 200 })
  assert.equal(courseTuitionCents(course, 'semester', 6), 80000)
  assert.equal(courseTuitionCents(course, 'monthly', 6), 20000)
  assert.equal(courseTuitionCents({ ...course, monthly_tuition_cents: null }, 'monthly'), 80000)
  assert.deepEqual(coursePricing({ cat: '中文', semesterTuition: 800, monthlyTuition: null, price: 200 }), { semester: 800, monthly: null })
})

test('Legacy Chinese monthly prices and other semester prices keep their existing billing amounts', () => {
  const chinese = { category: '中文', tuition_cents: 20000, terms: { billing_months: 4.5 } }
  assert.deepEqual(coursePricing(chinese), { semester: 900, monthly: 200 })
  assert.equal(courseTuitionCents(chinese, 'semester', 4.5), 90000)
  assert.equal(courseTuitionCents(chinese, 'monthly', 4.5), 20000)
  assert.deepEqual(coursePricing({ cat: '数学', price: 800 }), { semester: 800, monthly: null })
})

test('Tuition migration can run twice without changing legacy values; explicit prices persist and reject negatives', async () => {
  const db = new PGlite()
  try {
    await db.exec('create table public.courses(id integer primary key, tuition_cents integer); insert into courses values(1,20000);')
    const migration = await readFile(new URL('../supabase/migrations/20261126_course_tuition_options.sql', import.meta.url), 'utf8')
    await db.exec(migration)
    await db.exec(migration)
    assert.deepEqual((await db.query('select * from courses')).rows[0], { id: 1, tuition_cents: 20000, semester_tuition_cents: null, monthly_tuition_cents: null })
    await db.exec('update courses set semester_tuition_cents=80000, monthly_tuition_cents=20000 where id=1')
    const course = (await db.query('select * from courses')).rows[0]
    assert.equal(courseTuitionCents(course, 'semester', 6), 80000)
    assert.equal(courseTuitionCents(course, 'monthly', 6), 20000)
    await assert.rejects(db.exec('update courses set monthly_tuition_cents=-1'), /check constraint/)
    await assert.rejects(db.exec('update courses set semester_tuition_cents=-1'), /check constraint/)
  } finally {
    await db.close()
  }
})
