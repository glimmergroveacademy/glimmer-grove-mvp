import test from 'node:test'
import assert from 'node:assert/strict'
import { parseWeekdays, formatCourseSchedule } from '../src/courseSchedule.js'

test('Existing Chinese and English single-day courses keep their selected day', () => {
  for (const value of ['周一', '星期一', 'Monday']) assert.deepEqual(parseWeekdays(value), ['周一'])
  assert.deepEqual(parseWeekdays('星期天'), ['周日'])
  assert.deepEqual(parseWeekdays(''), [])
})

test('Multiple weekdays survive storage in the existing text field', () => {
  const days = ['周一', '周三', '周五']
  assert.deepEqual(parseWeekdays(days.join('、')), days)
  assert.deepEqual(parseWeekdays('Friday, Monday, Wednesday, Monday'), days)
})

test('Saved weekdays and hours take priority over category default hours', () => {
  assert.equal(formatCourseSchedule({ cat: '中文', weekday: '周一、周三', startsAt: '15:00', endsAt: '16:00' }), '周一、周三 15:00–16:00')
  assert.equal(formatCourseSchedule({ weekday: 'Monday, Friday', starts_at: '09:00:00', ends_at: '10:00:00' }), '周一、周五 09:00–10:00')
})

test('Courses with incomplete or legacy schedules still display available information', () => {
  assert.equal(formatCourseSchedule({ weekday: '周二、周四' }), '周二、周四')
  assert.equal(formatCourseSchedule({ time: '待学校确认' }), '待学校确认')
  assert.equal(formatCourseSchedule({ cat: '中文' }), '3:45-4:45 PM')
  assert.equal(formatCourseSchedule({}), '时间待定')
})
