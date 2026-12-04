import test from 'node:test'
import assert from 'node:assert/strict'
import { createCourseComparator, compareCourseGrades } from '../src/courseSorting.js'

const courses = [
  { id: 'r5', cat: 'Reading', title: 'A Reading', grades: ['Grade 5'] },
  { id: 'c3', cat: '中文', title: 'A 中文', grades: ['Grade 3'] },
  { id: 'm4', cat: '数学', title: 'A Math', grades: ['Grade 4'] },
  { id: 'art', cat: '美术', title: 'Art', grades: ['Kindergarten'] },
  { id: 'c1', cat: '中文', title: 'Z 中文', grades: ['Grade 1'] },
  { id: 'm1', cat: '数学', title: 'Z Math', grades: ['Grade 1'] },
  { id: 'r1', cat: 'Reading', title: 'Z Reading', grades: ['Grade 1','Grade 2'] }
]
const sorted = (sort) => courses.slice().sort(createCourseComparator(courses, {sort, titleOf: c => c.title, gradesOf: c => c.grades})).map(c => c.id)
test('Chinese stays first and ascending in every sort mode', () => {
  for (const mode of ['default','name-asc','name-desc','grade-asc','grade-desc']) assert.deepEqual(sorted(mode).slice(0,2),['c1','c3'])
})
test('Default groups math and reading by eligible grades despite titles and insertion order', () => {
  const ids = sorted('default')
  for (const subject of ['m','r']) assert.ok(ids.indexOf(`${subject}1`) < ids.indexOf(subject === 'm' ? 'm4' : 'r5'))
  const filtered = courses.filter(c => c.grades.includes('Grade 1'))
  assert.equal(filtered.sort(createCourseComparator(courses, {sort:'name-desc',titleOf:c=>c.title,gradesOf:c=>c.grades}))[0].id,'c1')
})
test('Eligible grades compare numerically, including multiple grades and kindergarten', () => {
  assert.ok(compareCourseGrades(['PreK'],['Kindergarten']) < 0)
  assert.ok(compareCourseGrades(['Grade 2'],['Grade 10']) < 0)
  assert.ok(compareCourseGrades(['Grade 5','Grade 1'],['Grade 2']) < 0)
  assert.ok(compareCourseGrades(['Grade 1','Grade 2'],['Grade 1','Grade 3']) < 0)
})
