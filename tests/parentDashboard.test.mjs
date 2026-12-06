import test from 'node:test'
import assert from 'node:assert/strict'
import {summarizeParentRequests,latestSchoolMessages} from '../src/parentDashboard.js'

test('Pending totals count individual courses and bus approvals, excluding decisions, withdrawals and replaced records',()=>{
  const apps=['submitted','under_review','accepted','waitlisted','declined','withdrawn','payment_open','enrolled'].map((status,index)=>({id:`a${index}`,studentId:'same-child',status}))
  apps.push({id:'archived',status:'submitted',supersededAt:'2026-12-05'})
  const buses=['pending','approved','active','withdrawn'].map((status,index)=>({id:`b${index}`,studentId:'same-child',status}))
  buses.push({id:'old-bus',status:'pending',supersededAt:'2026-12-05'})
  const result=summarizeParentRequests(apps,buses,item=>item.status==='payment_open')
  assert.deepEqual(result.waiting.map(item=>item.id),['a0','a1','b0'])
  assert.equal(result.current.length,10)
  assert.deepEqual(result.paymentOpen.map(item=>item.id),['a6'])
})

test('Latest notifications show actual school messages only in visible channels, sorted across office and courses',()=>{
  const tuple=(thread,role,sender,time,body)=>[thread,sender,'display time',body,1,role,sender,time]
  const messages=[tuple('office','admin','school','2026-12-01T10:00:00Z','Old office message'),tuple('class','teacher','teacher','2026-12-03T10:00:00Z','Newest class message'),tuple('office','parent','me','2026-12-04T10:00:00Z','My own reply'),tuple('private','teacher','other','2026-12-05T10:00:00Z','Private message'),tuple('office','admin','school','2026-12-02T10:00:00Z','New office message'),tuple('office','teacher','me','2026-12-06T10:00:00Z','My teacher account reply')]
  const threads=[{id:'office'},{id:'class'}]
  const result=latestSchoolMessages(messages,threads,'me')
  assert.deepEqual(result.map(item=>item.message[3]),['Newest class message','New office message','Old office message'])
  assert.deepEqual(latestSchoolMessages([],threads,'me'),[])
  assert.deepEqual(latestSchoolMessages(messages,[],'me'),[])
})
