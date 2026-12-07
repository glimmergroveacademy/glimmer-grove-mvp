import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceAmountCents,combinedInvoiceTotal,demoCombinedInvoiceDraft } from '../src/combinedInvoices.js'
import { invoicePaper } from '../src/invoiceTemplate.js'

test('Sample mixed invoice: half first month, semester classes and bus, waived registration sum to $1,600',()=>{
  const courses=[{id:'chinese',title:'中文',semesterTuition:1890,monthlyTuition:420},{id:'math',title:'数学',semesterTuition:450},{id:'music',title:'音乐',semesterTuition:240},{id:'art',title:'美术',semesterTuition:340}]
  const apps=courses.map(course=>({id:'app-'+course.id,courseIds:[course.id],paymentPreference:course.id==='chinese' ? '按月支付' : '一次性付清'}))
  const group={apps,transports:[{id:'bus',schoolName:'School',semesterFee:360,monthlyFee:null}]}
  const args={student:{id:'student',name:'示例学生',grade:'Grade 1'},parent:{id:'parent',full_name:'示例家长',email:'parent@example.test',phone:'555'},term:{id:'term',name:'2026 Fall',starts_on:'2026-08-15',year:2026,season:'fall'},courses,invoices:[]}
  const draft=demoCombinedInvoiceDraft(group,args)
  const monthly=draft.lines.find(line=>line.source_id==='app-chinese'),registration=draft.lines.find(line=>line.source_kind==='registration')
  const changes={[monthly.key]:invoiceAmountCents('210'),[registration.key]:0}
  assert.equal(combinedInvoiceTotal(draft,changes),160000)
  assert.equal(monthly.billing_period,'2026-08');assert.equal(draft.lines.find(line=>line.source_id==='app-math').billing_period,'整学期')
  const later=demoCombinedInvoiceDraft(group,{...args,invoices:[{studentId:'student',termId:'term',status:'unpaid',items:[{description:'注册费',amount:0}]}]})
  assert.equal(later.lines.some(line=>line.source_kind==='registration'),false,'waived registration is still recorded once per student/term')
  const otherTerm=demoCombinedInvoiceDraft(group,{...args,invoices:[{studentId:'student',termId:'old',status:'paid',items:[{description:'注册费',amount:50}]}]})
  assert.equal(otherTerm.lines.some(line=>line.source_kind==='registration'),true)
})

test('Invoice adjustments use integer cents; malformed input and fixed tuition changes are rejected',()=>{
  assert.equal(invoiceAmountCents('0'),0);assert.equal(invoiceAmountCents('123.40'),12340)
  for(const input of ['-1','1.001','1e3','NaN','','21474836.48']) assert.throws(()=>invoiceAmountCents(input))
  const draft={lines:[{key:'fixed',amount_cents:12345,editable:false},{key:'monthly',amount_cents:42000,editable:true}]}
  assert.throws(()=>combinedInvoiceTotal(draft,{fixed:0}),/只能调整/)
  assert.throws(()=>combinedInvoiceTotal(draft,{monthly:0.1}),/整数美分/)
  assert.equal(combinedInvoiceTotal(draft,{monthly:21000}),33345)
})

test('Printable invoice escapes personal text, shows per-line periods, reconciles adjustments and preserves contact snapshots',()=>{
  const base={id:'id',number:'2026F0007',student:'Changed name',total:1600,paid:100,status:'partial',due:'2026-08-20',issuedOn:'2026-08-11',
    snapshot:{student:{name:'示例 <学生>',grade:'Grade 1'},parent:{email:'original@example.test',phone:'555'}},items:[{description:'中文 <月费>',billingPeriod:'2026-08',amount:210},{description:'课程与校车',billingPeriod:'整学期',amount:1390}]}
  const html=invoicePaper(base)
  assert.ok(html.includes('2026F0007'));assert.ok(html.includes('示例 &lt;学生&gt;'));assert.ok(html.includes('original@example.test'))
  assert.equal(html.includes('Changed name'),false);assert.ok(html.includes('2026-08'));assert.ok(html.includes('整学期'));assert.ok(html.includes('$1,500.00'))
  assert.ok(invoicePaper({...base,total:1500}).includes('折扣、抵扣及其他调整'))
  assert.ok(invoicePaper({...base,status:'void'}).includes('待付金额 / Total Due</th><td>$0.00'))
})
