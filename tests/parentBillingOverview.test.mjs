import test from 'node:test'
import assert from 'node:assert/strict'
import {parentBillingOverview} from '../src/parentBillingOverview.js'

test('Unified parent summary separates actual payable balances from next-month estimates without charging reference copies',()=>{
 const bill={id:'a',studentId:'s',isPaymentVersion:true,payableVersion:true,billingMonth:'2027-01',status:'partial',total:100,paid:40,liveBalance:60}
 const invoices=[bill,{...bill,id:'b',billingMonth:'2026-12',total:50,paid:0,liveBalance:50},{...bill,id:'reference',isPaymentVersion:false,payableVersion:false,total:999},{...bill,id:'settled',status:'paid',liveBalance:0},{...bill,id:'paused',isPaymentVersion:false,payableVersion:false},{...bill,id:'other',studentId:'no-pay',billingMonth:'2026-12',liveBalance:1000}]
 const result=parentBillingOverview(invoices,[{renewalLines:[{amount_cents:2000}]}],'2027-01',i=>i.studentId!=='no-pay')
 assert.equal(result.balance,110);assert.equal(result.nextExpected,80);assert.deepEqual(result.payable.map(i=>i.id),['a','b'])
 assert.equal(parentBillingOverview([],[],'2027-01').balance,0)
 assert.equal(parentBillingOverview([{...bill,payableVersion:false}],[],'2027-01').balance,0)
})
