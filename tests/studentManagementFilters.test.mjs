import test from 'node:test'
import assert from 'node:assert/strict'
import {paidTransportStudentIds} from '../src/registeredStudents.js'
import {chineseCourseLevel,chineseLevelLabel,studentChineseLevels,filterStudentGroups} from '../src/studentManagementFilters.js'
import {childApplicationPage} from '../src/childApplicationList.js'

test('Paid school bus registrations qualify independently, including partial payment, while cancelled, pending and other terms do not',()=>{
 const request=(id,extra={})=>({id,studentId:'s-'+id,termId:'current',status:'approved',...extra})
 const requests=[request('full'),request('partial'),request('legacy',{paymentState:{has_payment:true}}),request('unpaid'),request('cancel',{status:'cancelled'}),request('pending',{status:'pending'}),request('old',{termId:'past'}),request('replaced',{supersededAt:'2026-01-01'}),request('camp')]
 const invoices=requests.map(r=>({studentId:r.studentId,termId:r.termId,transportRequestId:r.id,status:'paid',paid:100}))
 invoices.find(i=>i.studentId==='s-unpaid').paid=0;invoices.find(i=>i.studentId==='s-unpaid').status='unpaid'
 invoices.find(i=>i.studentId==='s-partial').status='partial';invoices.find(i=>i.studentId==='s-partial').paid=10
 invoices.find(i=>i.studentId==='s-camp').transportRequestId='some-other-transport'
 assert.deepEqual([...paidTransportStudentIds({termId:'current',requests,invoices})],['s-full','s-partial','s-legacy'])
 assert.equal(paidTransportStudentIds({requests,invoices}).size,0)
})

test('Chinese course grade comes from the course title, independently of eligible public-school grades',()=>{
 assert.equal(chineseCourseLevel({cat:'中文',title:'马立平中文 · Grade 2',eligibleGrades:['Grade 1']}),'Grade 2')
 assert.equal(chineseCourseLevel({category:'中文',title:'马立平中文 · 一年级',eligibleGrades:['Kindergarten']}),'Grade 1')
 assert.equal(chineseCourseLevel({cat:'中文',title:'马力平中文 · Kindergarten',eligibleGrades:['PreK']}),'Kindergarten')
 assert.equal(chineseCourseLevel({cat:'中文',title:'中文 · Grade 10'}),'Grade 10')
 assert.equal(chineseCourseLevel({cat:'中文',title:'马立平中文',eligibleGrades:['Grade 3']}),'__unlabeled','do not infer Chinese level from eligible grades')
 assert.equal(chineseCourseLevel({cat:'数学',title:'Math Grade 2'}),null)
 assert.equal(chineseLevelLabel('Grade 2'),'2年级')
 assert.equal(chineseLevelLabel('__none'),'暂无中文课程报名')
})

test('Search, Chinese grade, public grade, school and five-student pagination combine without mixing the two grades',()=>{
 const courses=[{id:'mlp',cat:'中文',title:'马立平中文 Grade 2',eligibleGrades:['Grade 1']},{id:'math',cat:'数学',title:'Math Grade 1'}]
 const levels=studentChineseLevels([{studentId:'a',courseId:'mlp'},{studentId:'b',courseId:'math'}],courses)
 const groups=[{studentId:'a',student:'Alice',studentNumber:'GGA-000001',chineseLevels:[...levels.get('a')],publicGrade:'Grade 1',publicSchool:'Oak Elementary'},{studentId:'b',student:'Bob',studentNumber:'GGA-000002',chineseLevels:[],publicGrade:'Grade 2',publicSchool:'Pine Elementary'}]
 assert.equal(filterStudentGroups(groups,{chineseGrade:'Grade 2',publicGrade:'一年级',school:' OAK Elementary '})[0].student,'Alice')
 assert.equal(filterStudentGroups(groups,{chineseGrade:'Grade 1'}).length,0)
 assert.equal(filterStudentGroups(groups,{chineseGrade:'__none'})[0].student,'Bob')
 assert.equal(childApplicationPage(filterStudentGroups(groups,{publicGrade:'Grade 1'}),{pendingOnly:false,query:'gga-000001'}).total,1)
 assert.equal(filterStudentGroups(groups,{publicGrade:'Grade 2',school:'Oak Elementary'}).length,0)
 const many=Array.from({length:12},(_,i)=>({...groups[0],student:'Student '+i,studentId:String(i)}))
 assert.equal(childApplicationPage(filterStudentGroups(many,{chineseGrade:'Grade 2'}),{pendingOnly:false,page:1}).items.length,5)
})
