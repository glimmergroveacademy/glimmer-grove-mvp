import test from 'node:test'
import assert from 'node:assert/strict'
import {studentMonthInvoiceNumber,invoiceNumberLabel,invoiceNumberMonth} from '../src/invoiceNumbers.js'
import {invoicePaper} from '../src/invoiceTemplate.js'
import {latestPublishedInvoices,publishedInvoiceModel} from '../src/invoiceVersions.js'

test('Student-month numbers use the chosen month; versions and Camp identifiers remain unambiguous',()=>{
 assert.equal(studentMonthInvoiceNumber('GGA-000001','2027-01'),'GGA-000001-202701')
 assert.equal(invoiceNumberLabel({number:'GGA-000001-202701'}),'GGA-000001-202701-V01')
 assert.equal(studentMonthInvoiceNumber('GGA-000001','2027-01',2),'GGA-000001-202701-C02')
 assert.equal(invoiceNumberLabel({number:'GGA-000001-202701',versionNumber:2}),'GGA-000001-202701-V02')
 assert.equal(invoiceNumberLabel({number:'GGA-000001-202701',versionNumber:2,snapshot:{show_ein:true}}),'GGA-000001-202701-V02-EIN')
 assert.equal(invoiceNumberLabel({number:'GGA-000001-202701-C02',versionNumber:12}),'GGA-000001-202701-C02-V12')
 assert.equal(invoiceNumberLabel({number:'2026F0007',versionNumber:2}),'2026F0007','existing document identifiers stay unchanged')
 assert.equal(invoiceNumberMonth({number:'GGA-000001-202701-C02'}),'2027-01')
 assert.equal(invoiceNumberMonth({number:'2026F0007'}),'')
 for(const [number,month] of [['GGA-1','2027-01'],['GGA-000001','2027-13'],['GGA-000001','202701']])assert.throws(()=>studentMonthInvoiceNumber(number,month))
 const invoice={id:'i',number:'GGA-000001-202701',total:100,paid:0,status:'unpaid',student:'Student Name',items:[{description:'Tuition',amount:100}],snapshot:{student:{studentNumber:'GGA-000001',name:'Student Name'}}}
 const versions=[{id:'one',invoiceId:'i',versionNumber:1,isPublished:true,billingMonth:'2027-01',document:invoice,payable:false},{id:'two',invoiceId:'i',versionNumber:2,isPublished:true,billingMonth:'2027-01',document:{...invoice,total:120},payable:true}]
 assert.equal(latestPublishedInvoices(versions).length,1,'published files do not create duplicate payment accounts')
 assert.equal(versions.filter(v=>v.isPublished).length,2,'both document versions remain available')
 const html=invoicePaper(publishedInvoiceModel(versions[1]))
 assert.ok(html.includes('GGA-000001-202701-V02'));assert.ok(html.includes('Student ID'));assert.ok(html.includes('GGA-000001'))
})
