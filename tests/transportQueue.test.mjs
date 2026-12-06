import test from 'node:test'
import assert from 'node:assert/strict'
import { transportWaitlistPositions, compareTransportRequests, transportRequestLabel } from '../src/transportQueue.js'

test('Bus queues are separate per school and semester; departed entries do not occupy positions',()=>{
  const base={termId:'spring',schoolName:'School A',status:'waitlisted',waitlistedAt:'2026-12-01T00:00:00Z'}
  const requests=[{...base,id:'second',waitlistedAt:'2026-12-02T00:00:00Z'},
    {...base,id:'first',schoolName:' school a '},{...base,id:'other-school',schoolName:'School B'},
    {...base,id:'other-term',termId:'fall'},{...base,id:'deleted',studentId:'deleted'},
    {...base,id:'old',supersededAt:'2026-12-03'},{...base,id:'cancelled',status:'cancelled'},
    {...base,id:'approved',status:'approved'},{...base,id:'pending',status:'pending'}]
  const positions=transportWaitlistPositions(requests,[{id:'deleted',deletedAt:'2026-12-03'}])
  assert.deepEqual(positions,{first:1,'other-school':1,'other-term':1,second:2})
  const sameSchool=requests.filter(item=>['first','second','approved','pending','cancelled'].includes(item.id))
  assert.deepEqual(sameSchool.sort((a,b)=>compareTransportRequests(a,b,positions)).map(item=>item.id),['approved','first','second','pending','cancelled'])
})

test('Bus labels reflect payment and preserve payment-at-cancellation instead of later bill changes',()=>{
  for(const status of ['approved','active']) {
    assert.equal(transportRequestLabel({status},{paid:false}),'已预留')
    assert.equal(transportRequestLabel({status},{paid:true}),'已付款')
  }
  assert.equal(transportRequestLabel({status:'cancelled',cancelledAfterPayment:false},{paid:true}),'已取消')
  assert.equal(transportRequestLabel({status:'cancelled',cancelledAfterPayment:true},{paid:false}),'付款后取消')
  assert.equal(transportRequestLabel({status:'waitlisted'},{position:2}),'候补第 2 位')
})
