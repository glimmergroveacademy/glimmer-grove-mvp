import test from 'node:test'
import assert from 'node:assert/strict'
import { teacherRosterEnrollments, rosterStudentCount } from '../src/teacherRoster.js'

const teacher = { id: 'teacher1', active: true }
const courses = [
  { id: 'c1', teacherId: 'teacher1', status: 'open' },
  { id: 'c2', teacherId: 'teacher1', status: 'closed' },
  { id: 'other', teacherId: 'teacher2', status: 'open' },
  { id: 'deleted', teacherId: 'teacher1', status: 'deleted' },
  { id: 'archived', teacherId: 'teacher1', deletedAt: '2026-12-04' }
]

test('No enrollment always means zero students, including absent or inactive teachers', () => {
  for (const person of [teacher, undefined, { ...teacher, active: false }]) {
    const rows = teacherRosterEnrollments(person, courses, [])
    assert.deepEqual(rows, [])
    assert.equal(rosterStudentCount(rows), 0)
  }
})

test('Dashboard and roster share active enrollment data and count children once across courses', () => {
  const enrollments = [
    { id: 'e1', courseId: 'c1', studentId: 's1', status: 'active' },
    { id: 'e2', courseId: 'c2', studentId: 's1', status: 'active' },
    { id: 'e3', courseId: 'c1', studentId: 's2', status: 'active' },
    { id: 'inactive', courseId: 'c1', studentId: 's3', status: 'inactive' },
    { id: 'other', courseId: 'other', studentId: 's4', teacherId: 'teacher1', status: 'active' },
    { id: 'deleted', courseId: 'deleted', studentId: 's5', status: 'active' },
    { id: 'archived', courseId: 'archived', studentId: 's6', status: 'active' },
    { id: 'missing', courseId: 'missing', studentId: 's7', teacherId: 'teacher1', status: 'active' }
  ]
  const original = structuredClone(enrollments)
  const rows = teacherRosterEnrollments(teacher, courses, enrollments)
  assert.deepEqual(rows.map(row => row.id), ['e1','e2','e3'])
  assert.equal(rosterStudentCount(rows), 2)
  assert.deepEqual(enrollments, original)
})

test('Current course assignments take precedence over an old teacher stored on enrollment data', () => {
  const rows = teacherRosterEnrollments(teacher, courses, [
    { id: 'valid', courseId: 'c1', studentId: 's1', teacherId: 'former-teacher', status: 'active' },
    { id: 'reassigned', courseId: 'other', studentId: 's2', teacherId: 'teacher1', status: 'active' }
  ])
  assert.deepEqual(rows.map(row => row.id), ['valid'])
})
