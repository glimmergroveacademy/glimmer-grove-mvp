import { invoiceAmountCents } from './combinedInvoices.js'
import { validateInvoiceEnglish,invoiceEnglishText } from './invoiceLanguage.js'

export function invoiceEditorRows(invoice) {
  const items=invoice.items?.length ? invoice.items : [{id:crypto.randomUUID(),description:invoice.item || 'Invoice Total',amount:invoice.total || 0,billingPeriod:invoice.periodLabel || 'Full Semester'}]
  return items.map(item=>({id:item.id || crypto.randomUUID(),description:invoiceEnglishText(item.description || 'Invoice Charge','Invoice Charge'),billing_period:invoiceEnglishText(item.billingPeriod || 'Full Semester','Full Semester'),
    amount_cents:item.source?.retained_amount_cents ?? (item.source?.excluded ? item.source?.original_amount_cents ?? 0 : Math.round((item.amount || 0)*100)),excluded:item.source?.excluded===true}))
}
export function validateInvoiceRows(rows,paidCents=0,creditCents=0) {
  if(!Array.isArray(rows) || !rows.length || rows.length>400 || rows.some(row=>!row || typeof row!=='object') || new Set(rows.map(row=>String(row.id).toLowerCase())).size!==rows.length) throw new Error('账单明细无效或重复，最多 400 项')
  const clean=rows.map(row=>{
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.id) || typeof row.excluded!=='boolean') throw new Error('账单项目标识无效')
    if(!Number.isSafeInteger(row.amount_cents)||row.amount_cents<0||row.amount_cents>2147483647) throw new Error('金额须为非负整数美分')
    return {id:row.id,description:validateInvoiceEnglish(row.description),billing_period:validateInvoiceEnglish(row.billing_period,{maxLength:80}),amount_cents:row.amount_cents,excluded:row.excluded}
  })
  if(!clean.some(row=>!row.excluded)) throw new Error('至少保留一项收费项目，金额可以为 0')
  const subtotal=clean.reduce((sum,row)=>sum+(row.excluded?0:row.amount_cents),0),total=subtotal-creditCents
  if(!Number.isSafeInteger(subtotal)||subtotal>2147483647) throw new Error('账单总额超出允许范围')
  if(total<paidCents || total<0) throw new Error('新总额不能低于已收款及已抵扣金额；请先另行处理退款或抵扣')
  return {rows:clean,subtotal,total}
}
export function invoiceWorkflowStatus(invoice) {
  if(invoice.status==='void') return '已作废'
  if(invoice.status==='paid') return '已支付'
  if((invoice.paid || 0)>0) return '部分付款'
  return invoice.publishedVersionId || invoice.emailDraftCreatedAt ? '待支付' : '待发送'
}
export function invoiceDeliveryStatus(invoice) {
  if(!invoice.emailDraftCreatedAt) return '待发送'
  return (invoice.lastDraftRevision || 0)<(invoice.revision || 1) ? '修改后待重新生成草稿' : '已生成邮件草稿'
}
export { invoiceAmountCents }
