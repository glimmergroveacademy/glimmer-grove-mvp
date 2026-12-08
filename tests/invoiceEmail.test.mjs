import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceEmailDraft,invoiceEmailSender } from '../src/invoiceEmail.js'

test('Gmail draft uses the invoiced parent, school account and edited invoice details without sending',()=>{
  const invoice={id:'uuid',number:'2026F0026',status:'partial',student:'Current Name',parentEmail:'new@example.test',total:260,paid:60,due:'2026-12-20',
    snapshot:{parent:{name:'Alex Parent',email:'original+parent@example.test'},student:{name:'Taylor Student'}},items:[{description:'Adjusted Camp Tuition',billingPeriod:'Full Semester',amount:260}]}
  const draft=invoiceEmailDraft(invoice)
  assert.equal(draft.from,invoiceEmailSender);assert.equal(draft.to,'original+parent@example.test')
  assert.match(draft.subject,/2026F0026 - Taylor Student/);assert.match(draft.body,/Adjusted Camp Tuition/);assert.match(draft.body,/Amount Due: \$200.00/)
  assert.ok(draft.body.includes('attached'));assert.ok(!draft.body.includes('Current Name'))
  assert.throws(()=>invoiceEmailDraft({...invoice,status:'void'}),/有效账单/)
  for(const email of ['','parent@example.test\r\nBcc: stranger@example.test','a@example.test,b@example.test']) assert.throws(()=>invoiceEmailDraft({...invoice,snapshot:{parent:{email}},parentEmail:''}),/家长邮箱/)
})
