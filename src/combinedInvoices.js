import {courseFees} from './courseFees.js'
import {trialPending} from './courseTrials.js'
import { coursePricing } from './coursePricing.js'
import { transportPricing } from './transportPricing.js'
import { invoiceEnglishText,validateInvoiceEnglish } from './invoiceLanguage.js'

export function invoiceAmountCents(value) {
  const text=String(value ?? '').trim()
  if(!/^\d+(\.\d{1,2})?$/.test(text)) throw new Error('金额须为非负金额，最多两位小数')
  const [whole,fraction='']=text.split('.')
  const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'))
  if(!Number.isSafeInteger(amount) || amount>2147483647) throw new Error('金额超出允许范围')
  return amount
}

export function combinedInvoiceLines(draft,adjustments={},excludedKeys=[],extraLines=[]) {
  if(!Array.isArray(excludedKeys) || excludedKeys.length>300 || new Set(excludedKeys).size!==excludedKeys.length || excludedKeys.some(key=>!draft.lines.some(line=>line.key===key))) throw new Error('移除的收费项目无效，请重新预览')
  if(!Array.isArray(extraLines) || extraLines.length>100 || extraLines.some(line=>!line || typeof line!=='object') || new Set(extraLines.map(line=>String(line.id).toLowerCase())).size!==extraLines.length) throw new Error('新增收费项目无效或重复，最多 100 项')
  for(const [key,value] of Object.entries(adjustments)) {
    if(!draft.lines.some(line=>line.key===key)) throw new Error('只能调整当前账单中的收费项目')
    if(typeof value!=='number' && (!value || typeof value!=='object' || Array.isArray(value) || !Object.keys(value).length || Object.keys(value).some(key=>!['amount_cents','description'].includes(key)))) throw new Error('账单调整格式错误')
  }
  const lines=draft.lines.map(line=>{
    const value=adjustments[line.key]
    const amount=typeof value==='number' ? value : value?.amount_cents ?? line.amount_cents
    if(!Number.isSafeInteger(amount) || amount<0 || amount>2147483647) throw new Error('金额须为非负整数美分')
    const description=validateInvoiceEnglish(value?.description ?? invoiceEnglishText(line.description))
    const excluded=excludedKeys.includes(line.key)
    return {...line,description,amount_cents:excluded ? 0 : amount,retained_amount_cents:amount,excluded,original_description:line.original_description ?? line.description,original_amount_cents:line.original_amount_cents ?? line.amount_cents}
  })
  for(const item of extraLines) {
    if(!item || typeof item!=='object' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id) || Object.keys(item).some(key=>!['id','description','billing_period','amount_cents'].includes(key))) throw new Error('新增收费项目格式错误')
    if(!Number.isSafeInteger(item.amount_cents) || item.amount_cents<0 || item.amount_cents>2147483647) throw new Error('金额须为非负整数美分')
    const description=validateInvoiceEnglish(item.description),period=validateInvoiceEnglish(item.billing_period,{maxLength:80})
    lines.push({key:`custom:${item.id}`,source_kind:'custom',source_id:item.id,component:'custom',period_key:'one-time',description,billing_period:period,amount_cents:item.amount_cents,original_description:description,original_amount_cents:item.amount_cents,editable:true,excluded:false})
  }
  return lines
}

export function combinedInvoiceTotal(draft,adjustments={},excludedKeys=[],extraLines=[]) {
  const total=combinedInvoiceLines(draft,adjustments,excludedKeys,extraLines).reduce((sum,line)=>sum+line.amount_cents,0)
  if(!Number.isSafeInteger(total) || total<0 || total>2147483647) throw new Error('账单总额超出允许范围')
  return total
}

export function demoCombinedInvoiceDraft(group,{student,parent,term,courses,invoices,plan='preferred',month}) {
  if(group.apps.some(trialPending))throw new Error('试课申请暂不开票，请等待家长确认注册并重新审核通过')
  const lines=[]
  const add=(kind,id,component,period,description,amount,editable)=>lines.push({
    key:[kind,id,component,period].join(':'),source_kind:kind,source_id:id,component,period_key:period,
    description:invoiceEnglishText(description),original_description:description,amount_cents:amount,original_amount_cents:amount,editable:true,
    billing_period:kind==='registration' ? 'One-time' : period.startsWith('full-semester') ? 'Full Semester' : period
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
      for(const fee of courseFees(course)) if(app['include'+fee.key[0].toUpperCase()+fee.key.slice(1)+'Fee']===true || fee.key==='book' && app.includeBookFee!==false) add('application',app.id,fee.key,'full-semester',`${course.title} ${fee.english}`,Math.round(fee.amount*100),false)
    }
  }
  for(const request of group.transports) {
    const price=transportPricing(request),monthly=price.monthly!=null && plan!=='semester'
    add('transport',request.id,'transport',monthly ? period : 'full-semester',`${request.schoolName} ${monthly ? '首期校车月费' : '学期校车费'}`,Math.round((monthly ? price.monthly : price.semester)*100),monthly)
  }
  const registrationBilled=invoices.some(invoice=>invoice.status!=='void' && invoice.studentId===student.id && invoice.termId===term.id && invoice.items?.some(item=>item.source?.component==='registration' || /注册费|registration fee/i.test(item.description)))
  if(group.apps.length && !registrationBilled) {
    add('registration',student.id,'registration',`full-semester:${term.id}`,'注册费',5000,true)
    lines.unshift(lines.pop())
  }
  return {student:{id:student.id,name:student.name,grade:student.grade,studentNumber:student.studentNumber},parent:{id:parent.id,name:parent.full_name,email:parent.email,phone:parent.phone},
    term:{id:term.id,name:term.name,year:term.year,season:term.season},month:period,plan,lines,preview_token:'local-demo'}
}
