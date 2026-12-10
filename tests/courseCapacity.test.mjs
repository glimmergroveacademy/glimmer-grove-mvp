import test from 'node:test'
import assert from 'node:assert/strict'
import {courseCapacity,parseCourseCapacity} from '../src/courseCapacity.js'

test('Available seats count approved and active students once and exclude old terms, withdrawals, drops and waitlists',()=>{
 const course={id:'c',termId:'t',capacity:10}
 const app=(studentId,status,other={})=>({studentId,status,courseIds:['c'],termId:'t',...other})
 const enrollment=(studentId,status='active',other={})=>({studentId,status,courseId:'c',termId:'t',...other})
 const apps=[app('a','accepted'),app('b','payment_open'),app('c','invoiced'),app('d','paid'),app('e','enrolled'),app('a','accepted'),app('pending','submitted'),app('review','under_review'),app('wait','waitlisted'),app('no','declined'),app('withdraw','withdrawn'),app('old','accepted',{supersededAt:'2026-12-01'}),app('drop','accepted',{droppedAt:'2026-12-01'}),app('term','accepted',{termId:'old'}),app('other','accepted',{courseIds:['other']})]
 const enrollments=[enrollment('a'),enrollment('e'),enrollment('f'),enrollment('f'),enrollment('cancelled','cancelled'),enrollment('dropped','active',{droppedAt:'2026-12-01'}),enrollment('term','active',{termId:'old'}),enrollment('other','active',{courseId:'other'})]
 assert.deepEqual(courseCapacity(course,apps,enrollments),{capacity:10,occupied:6,enrolled:3,reserved:3,remaining:4,percent:60,overCapacity:0})
 assert.equal(courseCapacity(course).remaining,10,'empty course has all seats available')
})

test('Approval uses a seat, final enrollment does not use it twice, dropping releases it and capacity edits recalculate',()=>{
 const course={id:'c',termId:'t',capacity:2},app={studentId:'s',courseIds:['c'],termId:'t',status:'submitted'},enrollments=[]
 assert.equal(courseCapacity(course,[app],enrollments).remaining,2)
 app.status='accepted';assert.equal(courseCapacity(course,[app],enrollments).remaining,1)
 app.status='enrolled';enrollments.push({studentId:'s',courseId:'c',termId:'t',status:'active'});assert.equal(courseCapacity(course,[app],enrollments).remaining,1)
 course.capacity=5;assert.equal(courseCapacity(course,[app],enrollments).remaining,4)
 app.status='withdrawn';app.droppedAt='2026-12-01';enrollments[0].status='cancelled';assert.equal(courseCapacity(course,[app],enrollments).remaining,5)
 const full=courseCapacity({...course,capacity:0},[],[{studentId:'s',courseId:'c',status:'active'}]);assert.equal(full.remaining,0);assert.equal(full.overCapacity,1);assert.ok(full.percent<=100)
})

test('Course total capacity must be an explicit positive integer; old courses retain the default',()=>{
 for(const value of ['',null,undefined,'0','-1','1.5','NaN','Infinity','1e3','2147483648'])assert.throws(()=>parseCourseCapacity(value),/课程总名额/)
 assert.equal(parseCourseCapacity('20'),20);assert.equal(parseCourseCapacity(1),1)
 assert.equal(courseCapacity({id:'legacy',seats:1}).remaining,12,'ignore obsolete placeholder seats')
})
