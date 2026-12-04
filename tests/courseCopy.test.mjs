import test from 'node:test'
import assert from 'node:assert/strict'
import { copyableTermIds } from '../src/courseCopy.js'

test('Only target and immediately preceding term are offered across a year boundary', () => {
  const terms = [
    { id: 'future', starts_on: '2027-08-01' },
    { id: 'old', starts_on: '2026-01-01' },
    { id: 'current', starts_on: '2027-01-01' },
    { id: 'previous', starts_on: '2026-08-01' }
  ]
  const original = structuredClone(terms)
  assert.deepEqual(copyableTermIds(terms, 'current'), ['current', 'previous'])
  assert.deepEqual(copyableTermIds(terms, 'previous'), ['previous', 'old'])
  assert.deepEqual(terms, original)
})

test('Actual start dates take priority over season labels and support demo dates', () => {
  const terms = [
    { id: 'winter', year: 2027, season: 'Winter', startsOn: '2027-01-01' },
    { id: 'spring', year: 2027, season: 'Spring', starts_on: '2027-03-01' },
    { id: 'fall', year: 2026, season: 'Fall', starts_on: '2026-08-01' }
  ]
  assert.deepEqual(copyableTermIds(terms, 'spring'), ['spring', 'winter'])
})

test('Legacy terms can be ordered by year and English or Chinese season', () => {
  const terms = [
    { id: 'new', year: 2027, season: 'Spring' },
    { id: 'previous', name: '2026 秋季学期' },
    { id: 'older', year: 2026, season: 'Summer' }
  ]
  assert.deepEqual(copyableTermIds(terms, 'new'), ['new', 'previous'])
})

test('First, undated and missing target terms never include arbitrary history', () => {
  const terms = [{ id: 'first', starts_on: '2026-01-01' }, { id: 'unknown', name: '无日期学期' }]
  assert.deepEqual(copyableTermIds(terms, 'first'), ['first'])
  assert.deepEqual(copyableTermIds(terms, 'unknown'), ['unknown'])
  assert.deepEqual(copyableTermIds(terms, 'missing'), [])
})
