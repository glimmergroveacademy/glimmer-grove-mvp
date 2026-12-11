import {invoiceNumberLabel} from './invoiceNumbers.js'
import { invoiceEnglishText,invoiceEnglishStatus,invoiceVisibleItems } from './invoiceLanguage.js'

export const invoiceEmailSender='glimmergroveacademy@gmail.com'
const money=amount=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount)

// Pure content builder. The server supplies the saved invoice and creates a
// draft with its PDF; this module never contacts Gmail or sends a message.
export function invoiceEmailDraft(invoice) {
  if(['void','draft'].includes(invoice.status)) throw new Error('请先生成有效账单，再起草邮件')
  const parent=invoice.snapshot?.parent || {},student=invoice.snapshot?.student || {},school=invoice.snapshot?.school || {}
  const to=String(parent.email || invoice.parentEmail || '').trim()
  if(!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(to)) throw new Error('这张账单缺少有效的家长邮箱，请先补全后再起草邮件')
  const number=String(invoiceNumberLabel(invoice)).replace(/[\r\n]/g,' ')
  const name=student.name || invoice.student || 'Student'
  const total=Number(invoice.total || 0),paid=Number(invoice.paid || 0),due=Math.max(0,total-paid)
  const lines=invoiceVisibleItems(invoice).map(item=>`- ${invoiceEnglishText(item.description,'Course / Transportation Charge')} (${invoiceEnglishText(item.billingPeriod || 'Full Semester','Full Semester')}): ${money(item.amount || 0)}`)
  const subject=`Glimmer Grove Academy - ${invoice.status==='paid' ? 'Paid Invoice' : 'Invoice'} ${number} - ${name}`.replace(/[\r\n]/g,' ')
  const intro=invoice.status==='paid' ? `Thank you for your payment. Please find attached the paid invoice ${number} for ${name}.` : `Please find attached invoice ${number} for ${name}.`
  const body=[`Dear ${parent.name || invoice.parent || 'Parent/Guardian'},`,'',intro,'',...lines,'',`Status: ${invoiceEnglishStatus(invoice.status)}`,`Invoice Total: ${money(total)}`,`Paid: ${money(paid)}`,`Amount Due: ${money(due)}`,invoice.due ? `Due Date: ${invoice.due}` : '', '',`Payment Method: Zelle to ${school.zelle || invoiceEmailSender}`,`Payment Memo: ${name} - ${number}`,'','Please contact us if you have any questions.','','Thank you,','Glimmer Grove Academy',`Phone: ${school.phone || '512-200-5002'}`].filter((line,index,all)=>line || index===0 || all[index-1]!==line).join('\n')
  return {from:invoiceEmailSender,to,subject,body}
}
