import test from 'node:test'
import assert from 'node:assert/strict'
import {applicationPaymentEnabled,invoicePaymentEnabled} from '../src/paymentAvailability.js'

test('Approval alone never enables payment; a public selected invoice is required, including on legacy application states',()=>{
 const app={status:'accepted'},invoice={id:'bill',status:'unpaid',total:100,paid:0,paymentVersionId:'v1'}
 const versions=[{id:'v1',invoiceId:'bill',isPublished:false}]
 assert.equal(applicationPaymentEnabled(app,null,versions),false)
 assert.equal(applicationPaymentEnabled(app,invoice,versions),false)
 versions[0].isPublished=true
 assert.equal(applicationPaymentEnabled(app,invoice,versions),true)
 assert.equal(applicationPaymentEnabled(app,{...invoice,paymentVersionId:null},versions),false)
 for(const status of ['payment_open','invoiced','paid','enrolled'])assert.equal(applicationPaymentEnabled({...app,status},invoice,versions),true)
 for(const status of ['submitted','under_review','waitlisted','declined','withdrawn'])assert.equal(applicationPaymentEnabled({...app,status},invoice,versions),false)
 assert.equal(applicationPaymentEnabled({...app,droppedAt:'now'},invoice,versions),false)
 versions[0].deletedAt='now';assert.equal(invoicePaymentEnabled(invoice,versions),false)
})
test('Server-checked parent versions control payment using their live balance, not the frozen PDF payment state',()=>{
 const invoice={status:'unpaid',total:100,paid:0,liveBalance:25,payableVersion:true,isPaymentVersion:true}
 assert.equal(invoicePaymentEnabled(invoice),true)
 assert.equal(invoicePaymentEnabled({...invoice,payableVersion:false}),false)
 assert.equal(invoicePaymentEnabled({...invoice,isPaymentVersion:false}),false)
 assert.equal(invoicePaymentEnabled({...invoice,liveBalance:0}),false)
 for(const status of ['paid','void','draft'])assert.equal(invoicePaymentEnabled({...invoice,status}),false)
})
