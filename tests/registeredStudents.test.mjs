import test from 'node:test'
import assert from 'node:assert/strict'
import {paidCourseRegistrations} from '../src/registeredStudents.js'
import {childApplicationPage} from '../src/childApplicationList.js'
const courses=[{id:'math',termId:'current',cat:'数学'},{id:'art',termId:'current',category:'美术'},{id:'camp',termId:'current',cat:'Camp'},{id:'old',termId:'past',cat:'中文'},{id:'deleted',termId:'current',cat:'数学',deletedAt:'2026-01-01'}]
const app=(studentId,course='math',extra={})=>({id:'a-'+studentId,studentId,courseIds:[course],termId:'current',status:'payment_open',...extra})
const bill=(studentId,extra={})=>({id:'i-'+studentId,studentId,termId:'current',applicationId:'a-'+studentId,status:'paid',total:100,paid:100,...extra})
const selected=(applications,invoices,enrollments=[],termId='current')=>paidCourseRegistrations({termId,courses,applications,invoices,enrollments})

test('Student management includes paid and partially paid ordinary courses before final enrollment, excluding Camp, bus-only and unpaid applications',()=>{
 const applications=[app('paid'),app('partial'),app('camp','camp'),app('unpaid'),app('pending','math',{status:'submitted'}),app('bus')]
 const invoices=[bill('paid'),bill('partial',{status:'partial',paid:20}),bill('camp'),bill('unpaid',{status:'unpaid',paid:0}),bill('pending'),bill('bus',{applicationId:null,transportRequestIds:['bus']})]
 assert.deepEqual(selected(applications,invoices),[{studentId:'paid',courseId:'math'},{studentId:'partial',courseId:'math'}])
})

test('Registration filtering uses matching student, term and live records, ignores withdrawn/replaced/deleted courses and void or draft bills',()=>{
 const applications=[app('old','old',{termId:'past'}),app('withdrawn','math',{status:'withdrawn'}),app('drop','math',{droppedAt:'2026-01-01'}),app('replaced','math',{supersededAt:'2026-01-01'}),app('deleted','deleted'),app('wrongstudent'),app('wrongterm'),app('void'),app('draft')]
 const invoices=applications.map(a=>bill(a.studentId));invoices.find(i=>i.studentId==='wrongstudent').studentId='someone-else';invoices.find(i=>i.studentId==='wrongterm').termId='past';invoices.find(i=>i.studentId==='void').status='void';invoices.find(i=>i.studentId==='draft').status='draft'
 assert.deepEqual(selected(applications,invoices),[])
 assert.deepEqual(selected(applications,[bill('old',{termId:'past'})],[],'past'),[{studentId:'old',courseId:'old'}])
 assert.deepEqual(selected([app('paid')],[bill('paid')],[],null),[])
})

test('Combined invoice links, line sources and direct legacy enrollment links qualify without counting published versions as extra payments',()=>{
 const applications=[app('combined','math'),app('lines','art'),app('source','art'),app('mixed','math',{courseIds:['math','camp']})]
 const invoices=[bill('combined',{applicationId:null,applicationIds:['a-combined','camp-other']}),bill('lines',{applicationId:null,items:[{applicationId:'a-lines'}]}),bill('source',{applicationId:null,items:[{source:{source_kind:'application',source_id:'a-source'}}]}),bill('mixed'),bill('legacy',{applicationId:null,enrollmentId:'e-legacy'})]
 const enrollments=[{id:'e-legacy',studentId:'legacy',courseId:'math',termId:'current',status:'active'},{id:'e-unpaid',studentId:'unpaid',courseId:'art',termId:'current',status:'active'},{id:'e-cancelled',studentId:'cancelled',courseId:'art',termId:'current',status:'cancelled'}]
 const rows=selected(applications,invoices,enrollments)
 assert.deepEqual(rows,[{studentId:'combined',courseId:'math'},{studentId:'lines',courseId:'art'},{studentId:'source',courseId:'art'},{studentId:'mixed',courseId:'math'},{studentId:'legacy',courseId:'math'}])
 assert.deepEqual(selected(applications,invoices.flatMap(i=>[i,i]),enrollments),rows,'one registration pair regardless of multiple settled bills')
})

test('Settled credit or a fully waived paid invoice remains registered, and student paging stays at five people',()=>{
 assert.equal(selected([app('credit')],[bill('credit',{paid:0,credit:100,total:0})]).length,1)
 assert.equal(selected([app('waiver')],[bill('waiver',{paid:0,total:0})]).length,1)
 const students=Array.from({length:12},(_,n)=>({student:'Student '+n,studentId:'s'+n}))
 assert.equal(childApplicationPage(students,{pendingOnly:false}).items.length,5)
 assert.equal(childApplicationPage(students,{pendingOnly:false,page:1}).items.length,5)
 assert.equal(childApplicationPage(students,{pendingOnly:false,page:2}).items.length,2)
})
