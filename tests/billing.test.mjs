import test from 'node:test'
import assert from 'node:assert/strict'
import { authenticatedUser, invoiceAmountDue, assertInvoiceCoursesActive } from '../src/server/billing.js'

const invoice = { parent_id: 'parent-1', application_id: 'app-1', status: 'partial', total_cents: 42000, paid_cents: 12000 }
test('Payment server rejects deleted course invoices and fails closed on lookup errors', async () => {
  const mock = (response) => ({ from: () => ({select: () => ({eq: () => ({...response, then: (resolve) => Promise.resolve(response).then(resolve), maybeSingle: async () => response})})}) })
  await assertInvoiceCoursesActive(mock({data:[{courses:{status:'open',deleted_at:null}}]}),invoice)
  await assert.rejects(assertInvoiceCoursesActive(mock({data:[{courses:{status:'deleted'}}]}),invoice), /付款操作已关闭/)
  await assert.rejects(assertInvoiceCoursesActive(mock({data:{courses:{deleted_at:'2026-12-04'}}}),{enrollment_id:'e1'}), /付款操作已关闭/)
  await assert.rejects(assertInvoiceCoursesActive(mock({error:{message:'offline'}}),invoice), /无法核验/)
})
test('Checkout uses the remaining invoice balance', () => {
  assert.equal(invoiceAmountDue(invoice, 'parent-1', 'enrolled',true), 30000)
  assert.equal(invoiceAmountDue(invoice, 'parent-1', 'accepted',true), 30000)
  assert.throws(()=>invoiceAmountDue(invoice,'parent-1','accepted',false),/published payment version/)
})

test('Combined checkout validates every linked course, including non-primary applications',async()=>{
  let ids
  const db={from:table=>({select:()=>table==='invoice_items' ? {eq:async()=>({data:[{application_id:'app-2'}]})} : {in:async(_,values)=>{ids=values;return {data:[{courses:{status:'open'}},{courses:{status:'deleted'}}]}}}})}
  await assert.rejects(assertInvoiceCoursesActive(db,{...invoice,id:'bill',generation_key:'key'}),/付款操作已关闭/)
  assert.deepEqual(ids,['app-1','app-2'])
  assert.equal(invoiceAmountDue({...invoice,generation_key:'key'},'parent-1','withdrawn',true),30000,'authorized family may settle the unchanged historical balance')
  assert.throws(()=>invoiceAmountDue({...invoice,generation_key:'key'},'parent-2','withdrawn'),/unavailable/)
})
test('Another family cannot pay or inspect an invoice', () => {
  assert.throws(() => invoiceAmountDue(invoice, 'parent-2', 'enrolled'), /unavailable/)
})
test('Review, withdrawn, void and paid invoices cannot open Checkout', () => {
  for (const state of ['submitted', 'under_review', 'withdrawn', 'waitlisted']) {
    assert.throws(() => invoiceAmountDue(invoice, 'parent-1', state,true), /not approved/)
  }
  for (const state of ['paid', 'void', 'draft']) {
    assert.throws(() => invoiceAmountDue({ ...invoice, status: state }, 'parent-1', 'enrolled',true), /not payable/)
  }
})
test('Negative and fractional cent balances are rejected', () => {
  for (const total of [100, 12000, 42000.5, NaN]) assert.throws(() => invoiceAmountDue({ ...invoice, total_cents: total }, 'parent-1', 'enrolled',true))
})
test('Server verifies bearer token with Supabase Auth', async () => {
  let calls = 0
  const auth = { auth: { getUser: async (token) => { calls++; return { data: { user: { id: token } }, error: null } } } }
  assert.equal(await authenticatedUser(new Request('https://example.test'), auth), null)
  assert.equal(calls, 0)
  assert.deepEqual(await authenticatedUser(new Request('https://example.test', { headers: { authorization: 'Bearer verified-user' } }), auth), { id: 'verified-user' })
})
