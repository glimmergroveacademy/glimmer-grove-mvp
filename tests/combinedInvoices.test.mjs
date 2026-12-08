import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceAmountCents,combinedInvoiceLines,combinedInvoiceTotal,demoCombinedInvoiceDraft } from '../src/combinedInvoices.js'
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
  assert.equal(monthly.billing_period,'2026-08');assert.equal(draft.lines.find(line=>line.source_id==='app-math').billing_period,'Full Semester')
  const later=demoCombinedInvoiceDraft(group,{...args,invoices:[{studentId:'student',termId:'term',status:'unpaid',items:[{description:'注册费',amount:0}]}]})
  assert.equal(later.lines.some(line=>line.source_kind==='registration'),false,'waived registration is still recorded once per student/term')
  const renamed=demoCombinedInvoiceDraft(group,{...args,invoices:[{studentId:'student',termId:'term',status:'paid',items:[{description:'Enrollment Charge Waived',amount:0,source:{component:'registration'}}]}]})
  assert.equal(renamed.lines.some(line=>line.source_kind==='registration'),false,'renaming a waived fee cannot charge registration again')
  const otherTerm=demoCombinedInvoiceDraft(group,{...args,invoices:[{studentId:'student',termId:'old',status:'paid',items:[{description:'注册费',amount:50}]}]})
  assert.equal(otherTerm.lines.some(line=>line.source_kind==='registration'),true)
})

test('All invoice charges and English names can be edited without changing source rates',()=>{
  assert.equal(invoiceAmountCents('0'),0);assert.equal(invoiceAmountCents('123.40'),12340)
  for(const input of ['-1','1.001','1e3','NaN','','21474836.48']) assert.throws(()=>invoiceAmountCents(input))
  const draft={lines:[{key:'fixed',amount_cents:12345,editable:false},{key:'monthly',amount_cents:42000,editable:true}]}
  assert.equal(combinedInvoiceTotal(draft,{fixed:0}),42000)
  assert.throws(()=>combinedInvoiceTotal(draft,{unknown:0}),/只能调整/)
  assert.throws(()=>combinedInvoiceTotal(draft,{monthly:0.1}),/整数美分/)
  assert.equal(combinedInvoiceTotal(draft,{monthly:21000}),33345)
  const lines=combinedInvoiceLines(draft,{fixed:{amount_cents:10000,description:'Adjusted Semester Tuition'}})
  assert.equal(lines[0].amount_cents,10000);assert.equal(lines[0].description,'Adjusted Semester Tuition');assert.equal(lines[0].original_amount_cents,12345)
  assert.equal(draft.lines[0].amount_cents,12345)
  for(const change of [{description:'中文学费'},{description:'  '},{amount_cents:-1},{amount_cents:1.5},{source_id:'other'},{}]) assert.throws(()=>combinedInvoiceLines(draft,{fixed:change}))
})

test('Printable invoice escapes personal text, shows per-line periods, reconciles adjustments and preserves contact snapshots',()=>{
  const base={id:'id',number:'2026F0007',student:'Changed name',total:1600,paid:100,status:'partial',due:'2026-08-20',issuedOn:'2026-08-11',
    snapshot:{student:{name:'Alex <Student>',grade:'一年级'},parent:{email:'original@example.test',phone:'555'}},items:[{description:'Chinese <Monthly Tuition>',billingPeriod:'2026-08',amount:210},{description:'Courses and Transportation',billingPeriod:'整学期',amount:1390}]}
  const html=invoicePaper(base)
  assert.ok(html.includes('2026F0007'));assert.ok(html.includes('Alex &lt;Student&gt;'));assert.ok(html.includes('original@example.test'))
  assert.equal(html.includes('Changed name'),false);assert.ok(html.includes('2026-08'));assert.ok(html.includes('Full Semester'));assert.ok(html.includes('$1,500.00'))
  assert.equal(/[\u3400-\u9fff]/u.test(html),false);assert.ok(html.includes('Grade 1'));assert.ok(html.includes('Partially Paid'))
  assert.ok(invoicePaper({...base,total:1500}).includes('Discounts, Credits and Other Adjustments'))
  assert.ok(invoicePaper({...base,status:'void'}).includes('Total Due</th><td>$0.00'))
  assert.equal(html.includes('EIN:'),false)
  const withEin=invoicePaper({...base,snapshot:{...base.snapshot,show_ein:true,school:{ein:'42-4044860'}}})
  assert.match(withEin,/<h2>INVOICE<\/h2><p class="invoice-ein">EIN: 42-4044860<\/p>/)
  assert.equal(invoicePaper({...base,snapshot:{...base.snapshot,show_ein:false,school:{ein:'42-4044860'}}}).includes('42-4044860'),false)
})

test('Removed fees are waived with original audit data, new charges affect totals and only visible rows reach the paid invoice',()=>{
  const draft={lines:[{key:'tuition',description:'Semester Tuition',amount_cents:45000},{key:'book',description:'Books / Materials',amount_cents:2000}]}
  const extra={id:'00000000-0000-0000-0000-000000000001',description:'Field Trip Fee',billing_period:'One-time',amount_cents:3500}
  const lines=combinedInvoiceLines(draft,{},['book'],[extra])
  assert.equal(combinedInvoiceTotal(draft,{},['book'],[extra]),48500)
  assert.equal(lines[1].excluded,true);assert.equal(lines[1].amount_cents,0);assert.equal(lines[1].original_amount_cents,2000)
  assert.equal(lines[2].source_kind,'custom');assert.equal(draft.lines[1].amount_cents,2000)
  assert.equal(combinedInvoiceTotal(draft,{},[],[extra]),50500,'restoring a fee restores its original amount')
  assert.throws(()=>combinedInvoiceLines(draft,{},['unknown']),/移除/)
  assert.throws(()=>combinedInvoiceLines(draft,{},['book','book']),/移除/)
  for(const invalid of [{...extra,amount_cents:-1},{...extra,description:''},{...extra,description:'费用'},{...extra,billing_period:'一次性'},{...extra,source_id:'tuition'}]) assert.throws(()=>combinedInvoiceLines(draft,{},[],[invalid]))
  assert.throws(()=>combinedInvoiceLines(draft,{},[],[extra,extra]),/重复/)
  const html=invoicePaper({id:'same-invoice',number:'2026F0026',status:'paid',total:485,paid:485,items:lines.map(line=>({description:line.description,amount:line.amount_cents/100,billingPeriod:line.billing_period,source:line}))})
  assert.ok(html.includes('Field Trip Fee'));assert.ok(!html.includes('Books / Materials'));assert.ok(html.includes('>Paid</span>'));assert.ok(html.includes('Total Due</th><td>$0.00'))
})
