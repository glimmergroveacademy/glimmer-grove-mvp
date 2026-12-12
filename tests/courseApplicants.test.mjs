import test from 'node:test'
import assert from 'node:assert/strict'
import {courseApplicantCounts} from '../src/courseApplicants.js'

test('Applicant counts include unreviewed and waitlisted requests, reclassify confirmed trials and exclude ended requests',()=>{
 const course={id:'c',termId:'t'}
 const app=(studentId,extra={})=>({studentId,termId:'t',courseIds:['c'],status:'submitted',...extra})
 const applications=[app('one'),app('two',{isTrial:true}),app('three',{isTrial:true,trialConfirmedAt:'today'}),app('four',{status:'waitlisted'}),app('five',{status:'declined'}),app('six',{status:'withdrawn'}),app('seven',{droppedAt:'today'}),app('eight',{supersededAt:'today'}),app('nine',{termId:'old'}),app('ten',{isTrial:true,status:'accepted'}),app('one',{isTrial:true}),app('deleted')]
 assert.deepEqual(courseApplicantCounts(course,applications,[{id:'deleted',deletedAt:'today'}]),{registration:3,trial:2})
 assert.deepEqual(courseApplicantCounts(course,[]),{registration:0,trial:0})
})
