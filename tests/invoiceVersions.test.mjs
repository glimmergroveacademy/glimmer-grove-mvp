import test from 'node:test'
import assert from 'node:assert/strict'
import { latestPublishedInvoices,snapshotInvoiceDocument,versionMatchesInvoice,restoreInvoiceVersion,compareInvoiceTime,mapInvoiceVersion } from '../src/invoiceVersions.js'

test('Parent defaults select only the latest published document and never a hidden current edit',()=>{
  const versions=[{id:'v1',invoiceId:'invoice',versionNumber:1,isPublished:true,document:{id:'invoice',total:100},payable:false},
    {id:'v2',invoiceId:'invoice',versionNumber:2,isPublished:true,document:{id:'invoice',total:120},payable:true,currentBalance:120},
    {id:'v3',invoiceId:'invoice',versionNumber:3,isPublished:false,document:{id:'invoice',total:999}},
    {id:'hidden',invoiceId:'other',versionNumber:4,isPublished:false,document:{id:'other',total:999}}]
  const invoices=latestPublishedInvoices(versions)
  assert.equal(invoices.length,1);assert.equal(invoices[0].total,120);assert.equal(invoices[0].versionId,'v2');assert.equal(invoices[0].liveBalance,120)
})

test('Invoice lists use publication month before creation time and exclude deleted versions',()=>{
  const versions=[{id:'old',invoiceId:'a',versionNumber:1,isPublished:true,billingMonth:'2027-03-01',createdAt:'2027-10-01',document:{id:'a',issuedOn:'2027-10-01'}},
    {id:'new',invoiceId:'b',versionNumber:1,isPublished:true,billingMonth:'2027-09-01',createdAt:'2027-01-01',document:{id:'b',issuedOn:'2027-01-01'}},
    {id:'deleted',invoiceId:'c',versionNumber:3,isPublished:true,deletedAt:'2027-10-01',billingMonth:'2027-10-01',document:{id:'c'}}]
  assert.deepEqual(latestPublishedInvoices(versions).map(v=>v.id),['b','a'])
  assert.deepEqual(versions.slice(0,2).sort(compareInvoiceTime).map(v=>v.id),['new','old'])
  assert.equal(latestPublishedInvoices(versions)[0].billingMonth,'2027-09-01')
  const mapped=mapInvoiceVersion({id:'v',billing_month:'2027-09-01',is_camp:true,first_published_at:'2027-01-01',deleted_at:'2027-02-01'})
  assert.equal(mapped.billingMonth,'2027-09-01');assert.equal(mapped.isCamp,true);assert.equal(mapped.deletedAt,'2027-02-01');assert.equal(mapped.firstPublishedAt,'2027-01-01')
})
test('Saved document snapshots do not change with later invoice edits or expose draft/checkout metadata',()=>{
  const invoice={id:'invoice',revision:1,total:100,paid:0,status:'unpaid',items:[{description:'Math',amount:100}],checkoutSession:'private-session',emailDraftCreatedAt:'private-mail-state',editHistory:['audit']}
  const document=snapshotInvoiceDocument(invoice),version={document}
  assert.equal('checkoutSession' in document,false);assert.equal('editHistory' in document,false)
  invoice.items[0].description='Private new title';assert.equal(document.items[0].description,'Math')
  assert.equal(versionMatchesInvoice(version,{...document,paid:100,status:'paid'}),true,'payment alone does not change published commercial terms')
  assert.equal(versionMatchesInvoice(version,{...document,revision:2}),true,'revision counters alone do not block a deliberately restored payment document')
  assert.equal(versionMatchesInvoice(version,{...document,total:120}),false,'a different charge still needs explicit restoration')
})

test('Selecting an old or EIN document restores its amount without replacing receipts or catalog state',()=>{
 const invoice={id:'i',total:120,paid:40,credit:0,status:'partial',revision:5,paymentVersionId:'new',items:[{id:'x',description:'New tuition',amount:120}],snapshot:{show_ein:false},method:'quickpay'}
 const version={id:'old',document:snapshotInvoiceDocument({...invoice,total:100,paid:0,status:'unpaid',revision:1,items:[{id:'x',description:'Old tuition',amount:100}],snapshot:{show_ein:true}})}
 const frozen=JSON.stringify(version)
 restoreInvoiceVersion(invoice,version)
 assert.equal(invoice.total,100);assert.equal(invoice.paid,40);assert.equal(invoice.status,'partial');assert.equal(invoice.revision,6);assert.equal(invoice.currentVersionId,'old');assert.equal(invoice.method,'quickpay')
 assert.equal(versionMatchesInvoice(version,invoice),true);assert.equal(JSON.stringify(version),frozen)
 assert.throws(()=>restoreInvoiceVersion({...invoice,paid:101},version),/低于已收款/)
 assert.throws(()=>restoreInvoiceVersion({...invoice,credit:1},version),/抵扣金额/)
 assert.throws(()=>restoreInvoiceVersion({...invoice,stripeCheckoutSessionId:'open'},version),/银行卡结账/)
})
