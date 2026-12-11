import test from 'node:test'
import assert from 'node:assert/strict'
import {chicagoMonth,monthInTerm,monthlyRenewalGroups} from '../src/monthlyBilling.js'
import {recentTransactionPage} from '../src/billingTransactions.js'
import {studentCreditBalance,studentCreditPage} from '../src/studentCredits.js'

test('Month boundaries follow Chicago and a May-ending term has no June renewals',()=>{
 assert.equal(chicagoMonth(new Date('2027-01-01T01:00:00Z'),1),'2027-01')
 assert.equal(chicagoMonth(new Date('2026-12-15T12:00:00Z'),1),'2027-01')
 const term={starts_on:'2027-01-10',ends_on:'2027-05-25'}
 assert.equal(monthInTerm(term,'2027-05'),true);assert.equal(monthInTerm(term,'2027-06'),false)
 assert.equal(monthInTerm(term,'2026-12'),false);assert.equal(monthInTerm({},'2027-05'),false)
})
test('Renewal groups combine monthly courses and bus by student, omit semester/Camp/dropped/previously billed fees, and use the final month rate',()=>{
 const input={month:'2027-05',termId:'spring',terms:[{id:'spring',starts_on:'2027-01-01',ends_on:'2027-05-31'}],students:[{id:'s',name:'Student',parentId:'p'}],
  applications:[{id:'monthly',studentId:'s',termId:'spring',status:'enrolled',courseIds:['m']},{id:'semester',studentId:'s',termId:'spring',status:'enrolled',courseIds:['sem']},{id:'camp',studentId:'s',termId:'spring',status:'enrolled',courseIds:['camp']},{id:'dropped',studentId:'s',termId:'spring',status:'withdrawn',courseIds:['m']}],
  courses:[{id:'m',title:'Math',cat:'数学',semesterTuition:1000,monthlyTuition:200,lastMonthTuition:100},{id:'sem',title:'Reading',semesterTuition:1000,monthlyTuition:250},{id:'camp',cat:'Camp',semesterTuition:1000,monthlyTuition:50}],
  transports:[{id:'bus',studentId:'s',termId:'spring',schoolName:'School',status:'active',semesterFee:500,monthlyFee:100}],
  invoices:[{id:'first',status:'paid',items:[...['monthly','camp','dropped'].map(applicationId=>({applicationId,source:{component:'tuition',period_key:'2027-01'}})),{applicationId:'semester',source:{component:'tuition',period_key:'full-semester'}},{transportRequestId:'bus',source:{component:'transport',period_key:'2027-01'}}]}]}
 const groups=monthlyRenewalGroups(input)
 assert.equal(groups.length,1);assert.equal(groups[0].renewalLines.length,2)
 assert.deepEqual(groups[0].apps.map(a=>a.id),['monthly']);assert.equal(groups[0].renewalLines.reduce((n,l)=>n+l.amount_cents,0),20000)
 assert.equal(monthlyRenewalGroups({...input,month:'2027-06'}).length,0)
 const billed={status:'unpaid',items:groups[0].renewalLines.map(source=>({applicationId:source.source_kind==='application'?source.source_id:null,transportRequestId:source.source_kind==='transport'?source.source_id:null,source}))}
 assert.equal(monthlyRenewalGroups({...input,invoices:[...input.invoices,billed]}).length,0)
 assert.equal(monthlyRenewalGroups({...input,students:[{...input.students[0],deletedAt:'now'}]}).length,0)
})
test('Recent transactions combine current-term, designated-payment, name and payment-state filters before 20-row pagination',()=>{
 const invoices=Array.from({length:43},(_,n)=>({id:String(n),termId:'current',paymentVersionId:'pay'+n,student:n<23?'Allison Wang':'Taylor Smith',status:n%2?'partial':'unpaid',paid:n%2?10:0,total:100,billingMonth:'2027-01'}))
 invoices.push({...invoices[0],id:'old',termId:'old'},{...invoices[0],id:'reference',paymentVersionId:null})
 assert.equal(recentTransactionPage(invoices,{termId:'current'}).items.length,20)
 assert.equal(recentTransactionPage(invoices,{termId:'current',page:2}).items.length,3)
 assert.equal(recentTransactionPage(invoices,{termId:'current'}).total,43)
 assert.equal(recentTransactionPage(invoices,{termId:'current',query:'ALLISON  WANG'}).total,23)
 assert.equal(recentTransactionPage(invoices,{termId:'current',query:'Allison',status:'partial'}).total,11)
 assert.equal(recentTransactionPage(invoices,{termId:'current',query:'absent',page:9}).page,0)
})

test('Student credit balances never pool siblings and the positive-balance list has at most ten students per page',()=>{
 const students=Array.from({length:23},(_,i)=>({id:'s'+i,name:'Student '+String(i).padStart(2,'0')}))
 const entries=students.map(s=>({student_id:s.id,amount_cents:1000,parent_id:'same-parent'}))
 entries.push({student_id:'s0',amount_cents:-1000,parent_id:'same-parent'},{student_id:null,amount_cents:500,parent_id:'same-parent'})
 assert.equal(studentCreditBalance(entries,'s0'),0);assert.equal(studentCreditBalance(entries,'s1'),1000)
 assert.equal(studentCreditPage(students,entries).total,22);assert.equal(studentCreditPage(students,entries).items.length,10)
 assert.equal(studentCreditPage(students,entries,2).items.length,2)
 assert.equal(studentCreditPage(students,entries,99).page,2)
})
