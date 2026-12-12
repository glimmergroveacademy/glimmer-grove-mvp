import {coursePricing} from './coursePricing.js'
import {transportPricing} from './transportPricing.js'
import {invoiceEnglishText} from './invoiceLanguage.js'
import {trialPending} from './courseTrials.js'

export function chicagoMonth(date=new Date(),offset=0) {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(date)
 const d=new Date(Date.UTC(Number(parts.find(p=>p.type==='year').value),Number(parts.find(p=>p.type==='month').value)-1+offset,1))
 return d.toISOString().slice(0,7)
}
export function monthInTerm(term,month) {
 const start=(term?.starts_on || term?.startsOn || '').slice(0,7),end=(term?.ends_on || term?.endsOn || '').slice(0,7)
 return Boolean(start && end && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month>=start && month<=end)
}
export function monthlyRenewalGroups({applications=[],transports=[],students=[],courses=[],terms=[],invoices=[],month,termId}) {
 const groups=new Map(),validInvoices=invoices.filter(i=>i.status!=='void')
 const sourceItems=(kind,id)=>validInvoices.flatMap(i=>(i.items || []).filter(x=>(kind==='application'?x.applicationId===id:x.transportRequestId===id) || x.source?.source_kind===kind && x.source?.source_id===id))
 const recurring=(kind,id,component)=>{
   const items=sourceItems(kind,id).filter(x=>x.source?.component===component)
   return items.some(x=>/^\d{4}-\d{2}$/.test(x.source?.period_key || '') && x.source.period_key<=month)
     && !items.some(x=>String(x.source?.period_key || '').startsWith('full-semester'))
 }
 const add=(record,kind,description,amount)=>{
   if(sourceItems(kind,record.id).some(x=>x.source?.component===(kind==='application'?'tuition':'transport') && x.source?.period_key===month))return
   const student=students.find(s=>s.id===record.studentId),term=terms.find(t=>t.id===record.termId)
   if(!student || student.deletedAt || termId && term?.id!==termId || !monthInTerm(term,month))return
   const key=[record.studentId,record.termId,month].join(':')
   if(!groups.has(key))groups.set(key,{key,studentId:student.id,student:student.name,parentId:student.parentId,parent:record.parent,termId:term.id,month,apps:[],transports:[],renewalLines:[]})
   const group=groups.get(key);group[kind==='application'?'apps':'transports'].push(record)
   group.renewalLines.push({key:[kind,record.id,kind==='application'?'tuition':'transport',month].join(':'),source_kind:kind,source_id:record.id,component:kind==='application'?'tuition':'transport',period_key:month,
     description:invoiceEnglishText(description),amount_cents:Math.round(amount*100),original_amount_cents:Math.round(amount*100),billing_period:month,editable:true})
 }
 for(const app of applications) {
   if(trialPending(app) || app.droppedAt || app.supersededAt || !['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status) || !recurring('application',app.id,'tuition'))continue
   for(const courseId of app.courseIds || []) {
     const course=courses.find(c=>c.id===courseId),term=terms.find(t=>t.id===app.termId)
     if(!course || course.deletedAt || course.status==='deleted' || (course.cat || course.category)?.toLowerCase()==='camp')continue
     let rate=coursePricing(course).monthly
     const last=course.lastMonthTuition ?? (course.last_month_tuition_cents==null?null:course.last_month_tuition_cents/100)
     if((term?.ends_on || term?.endsOn || '').slice(0,7)===month && last!=null)rate=last
     if(rate!=null)add(app,'application',course.title+' Monthly Tuition',rate)
   }
 }
 for(const bus of transports)if(!bus.supersededAt && ['approved','active'].includes(bus.status) && recurring('transport',bus.id,'transport')) {
   const rate=transportPricing(bus).monthly;if(rate!=null)add(bus,'transport',bus.schoolName+' Monthly Transportation',rate)
 }
 return [...groups.values()].map(group=>({...group,apps:[...new Map(group.apps.map(a=>[a.id,a])).values()],
   invoice:validInvoices.find(i=>i.studentId===group.studentId && i.termId===group.termId && (i.periodKey || i.billingMonth || '').slice(0,7)===month)}))
}
