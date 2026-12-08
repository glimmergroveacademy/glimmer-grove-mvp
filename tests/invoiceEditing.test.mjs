import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceEditorRows,validateInvoiceRows,invoiceWorkflowStatus,invoiceDeliveryStatus } from '../src/invoiceEditing.js'

test('Invoice delivery and payment labels distinguish never drafted, drafted, revised and paid invoices',()=>{
  const invoice={status:'unpaid',revision:1,total:120,paid:0}
  assert.equal(invoiceWorkflowStatus(invoice),'待发送');assert.equal(invoiceDeliveryStatus(invoice),'待发送')
  const drafted={...invoice,emailDraftCreatedAt:'2026-12-08',lastDraftRevision:1}
  assert.equal(invoiceWorkflowStatus(drafted),'待支付');assert.equal(invoiceDeliveryStatus(drafted),'已生成邮件草稿')
  assert.equal(invoiceDeliveryStatus({...drafted,revision:2}),'修改后待重新生成草稿')
  assert.equal(invoiceWorkflowStatus({...invoice,paid:30,status:'partial'}),'部分付款')
  assert.equal(invoiceWorkflowStatus({...invoice,paid:120,status:'paid'}),'已支付')
})
test('Invoice editor restores waived amounts, validates new rows and protects received payments',()=>{
  const invoice={items:[{id:'00000000-0000-0000-0000-000000000001',description:'Math Tuition',amount:0,billingPeriod:'Full Semester',source:{excluded:true,retained_amount_cents:43000,original_amount_cents:45000}}]}
  const rows=invoiceEditorRows(invoice)
  assert.equal(rows[0].amount_cents,43000);assert.equal(rows[0].excluded,true)
  rows[0].excluded=false
  assert.equal(validateInvoiceRows(rows,40000).total,43000)
  assert.equal(validateInvoiceRows(rows,38000,5000).total,38000,'applied credits remain deducted after editing')
  assert.throws(()=>validateInvoiceRows(rows,40000,5000),/不能低于已收款/)
  assert.throws(()=>validateInvoiceRows(rows,45000),/不能低于已收款/)
  assert.throws(()=>validateInvoiceRows([{...rows[0],description:'学费'}]),/英文/)
  assert.throws(()=>validateInvoiceRows([{...rows[0],amount_cents:1.1}]),/整数美分/)
  assert.throws(()=>validateInvoiceRows([{...rows[0],excluded:true}]),/至少保留/)
})
