import test from 'node:test'
import assert from 'node:assert/strict'
import { latestPublishedInvoices,snapshotInvoiceDocument,versionMatchesInvoice } from '../src/invoiceVersions.js'

test('Parent defaults select only the latest published document and never a hidden current edit',()=>{
  const versions=[{id:'v1',invoiceId:'invoice',versionNumber:1,isPublished:true,document:{id:'invoice',total:100},payable:false},
    {id:'v2',invoiceId:'invoice',versionNumber:2,isPublished:true,document:{id:'invoice',total:120},payable:true,currentBalance:120},
    {id:'v3',invoiceId:'invoice',versionNumber:3,isPublished:false,document:{id:'invoice',total:999}},
    {id:'hidden',invoiceId:'other',versionNumber:4,isPublished:false,document:{id:'other',total:999}}]
  const invoices=latestPublishedInvoices(versions)
  assert.equal(invoices.length,1);assert.equal(invoices[0].total,120);assert.equal(invoices[0].versionId,'v2');assert.equal(invoices[0].liveBalance,120)
})
test('Saved document snapshots do not change with later invoice edits or expose draft/checkout metadata',()=>{
  const invoice={id:'invoice',revision:1,total:100,paid:0,status:'unpaid',items:[{description:'Math',amount:100}],checkoutSession:'private-session',emailDraftCreatedAt:'private-mail-state',editHistory:['audit']}
  const document=snapshotInvoiceDocument(invoice),version={document}
  assert.equal('checkoutSession' in document,false);assert.equal('editHistory' in document,false)
  invoice.items[0].description='Private new title';assert.equal(document.items[0].description,'Math')
  assert.equal(versionMatchesInvoice(version,{...document,paid:100,status:'paid'}),true,'payment alone does not change published commercial terms')
  assert.equal(versionMatchesInvoice(version,{...document,revision:2}),false,'an unpublished edit cannot collect money through a previous version')
})
