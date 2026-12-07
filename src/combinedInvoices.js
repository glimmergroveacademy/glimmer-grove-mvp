import { coursePricing } from './coursePricing.js'
import { transportPricing } from './transportPricing.js'

export function invoiceAmountCents(value) {
  const text=String(value ?? '').trim()
  if(!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('金额须为非负金额，最多两位小数')
  const [whole,fraction='']=text.split('.')
  const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'))
  if(!Number.isSafeInteger(amount) || amount>2147483647) throw new Error('金额超出允许范围')
  return amount
}

export function combinedInvoiceTotal(draft,adjustments={}) {
  for(const [key,amount] of Object.entries(adjustments)) {
    if(!draft.lines.some(line=>line.key===key && line.editable)) throw new Error('只能调整首期月费和注册费')
    if(!Number.isSafeInteger(amount) || amount<0) throw new Error('金额须为非负整数美分')
  }
  const total=draft.lines.reduce((sum,line)=>sum+(adjustments[line.key] ?? line.amount_cents),0)
  if(!Number.isSafeInteger(total) || total<0 || total>2147483647) throw new Error('账单总额超出允许范围')
  return total
}

export function demoCombinedInvoiceDraft(group,{student,parent,term,courses,invoices,plan='preferred',month}) {
  const lines=[]
  const add=(kind,id,component,period,description,amount,editable)=>lines.push({
    key:[kind,id,component,period].join(':'),source_kind:kind,source_id:id,component,period_key:period,
    description,amount_cents:amount,original_amount_cents:amount,editable,
    billing_period:kind==='registration' ? '一次性' : period.startsWith('full-semester') ? '整学期' : period
  })
  const period=month || (term.starts_on || term.startsOn || '').slice(0,7) || new Date().toISOString().slice(0,7)
  const months=Number(term.billing_months || term.billingMonths || 4.5)
  for(const app of group.apps) {
    for(const id of app.courseIds) {
      const course=courses.find(item=>item.id===id)
      if(!course) throw new Error('找不到课程资料')
      const price=coursePricing(course,months)
      const monthly=price.monthly!=null && (plan==='monthly' || plan==='preferred' && /按月支付/.test(app.paymentPreference || app.notes || ''))
      add('application',app.id,'tuition',monthly ? period : 'full-semester',`${course.title} ${monthly ? '首期月费' : '学期学费'}`,
        monthly && course.firstMonthTuition!=null ? Math.round(course.firstMonthTuition*100) : Math.round((monthly ? price.monthly : price.semester)*100),monthly)
      if(app.includeBookFee!==false && course.bookFee) add('application',app.id,'book','full-semester',`${course.title} 书本/材料费`,Math.round(course.bookFee*100),false)
    }
  }
  for(const request of group.transports) {
    const price=transportPricing(request),monthly=price.monthly!=null && plan!=='semester'
    add('transport',request.id,'transport',monthly ? period : 'full-semester',`${request.schoolName} ${monthly ? '首期校车月费' : '学期校车费'}`,Math.round((monthly ? price.monthly : price.semester)*100),monthly)
  }
  const registrationBilled=invoices.some(invoice=>invoice.status!=='void' && invoice.studentId===student.id && invoice.termId===term.id && invoice.items?.some(item=>/注册费|registration fee/i.test(item.description)))
  if(group.apps.length && !registrationBilled) {
    add('registration',student.id,'registration',`full-semester:${term.id}`,'注册费',5000,true)
    lines.unshift(lines.pop())
  }
  return {student:{id:student.id,name:student.name,grade:student.grade},parent:{id:parent.id,name:parent.full_name,email:parent.email,phone:parent.phone},
    term:{id:term.id,name:term.name,year:term.year,season:term.season},month:period,plan,lines,preview_token:'local-demo'}
}
