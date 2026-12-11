import test from 'node:test'
import assert from 'node:assert/strict'
import {studentTimetable} from '../src/studentTimetable.js'

test('Timetables cover Monday-Friday, preserve status colors, detect overlaps and never mix students, terms or cancelled applications',()=>{
 const courses=[{id:'chinese',title:'Chinese',weekday:'周一、周三',startsAt:'15:30',endsAt:'16:30'},
  {id:'math',title:'Math',weekday:'Monday',startsAt:'16:00',endsAt:'17:00'},
  {id:'weekend',title:'Weekend',weekday:'周日',startsAt:'10:00',endsAt:'11:00'},
  {id:'missing',title:'Missing time',weekday:'周五'},
  {id:'deleted',weekday:'周二',startsAt:'15:00',endsAt:'16:00',deletedAt:'now'},
  {id:'camp',cat:'Camp',weekday:'周五',startsAt:'15:00',endsAt:'16:00'}]
 const app=(id,courseIds,status='submitted',extra={})=>({id,studentId:'s',termId:'spring',courseIds,status,...extra})
 const applications=[app('a',['chinese'],'payment_open',{timetableStatus:'paid'}),app('b',['math'],'waitlisted'),app('w',['weekend'],'accepted'),app('m',['missing'],'enrolled'),app('d',['deleted']),app('c',['camp']),app('withdrawn',['chinese'],'withdrawn'),app('rejected',['chinese'],'declined'),app('dropped',['chinese'],'accepted',{droppedAt:'now'}),app('older',['chinese'],'accepted',{supersededAt:'now'}),app('other',['chinese'],'accepted',{studentId:'other'}),app('oldterm',['chinese'],'accepted',{termId:'old'})]
 const before=JSON.stringify(applications)
 const result=studentTimetable({applications,courses,studentId:'s',termId:'spring'})
 assert.deepEqual(result.days,['周一','周二','周三','周四','周五']);assert.equal(result.slots.length,2)
 assert.equal(result.slots[0].label,'15:30–16:30');assert.equal(result.slots[0].cells[0][0].status,'paid')
 assert.equal(result.slots[0].cells[0][0].overlap,true);assert.equal(result.slots[0].cells[2][0].overlap,false)
 assert.equal(result.hasOverlaps,true);assert.equal(result.slots[1].cells[0][0].label,'候补')
 assert.deepEqual(result.unscheduled.map(e=>e.reason),['仅周末上课','上课时间待定'])
 assert.equal(JSON.stringify(applications),before)
 assert.equal(studentTimetable({applications,courses,studentId:'absent',termId:'spring'}).slots.length,0)
})
