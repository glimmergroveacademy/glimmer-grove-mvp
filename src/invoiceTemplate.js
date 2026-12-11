import {invoiceNumberLabel} from './invoiceNumbers.js'
import { invoiceEnglishText,invoiceEnglishGrade,invoiceEnglishStatus,invoiceSchoolAddress,invoiceVisibleItems } from './invoiceLanguage.js'

const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char])
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100)

export function invoicePaper(invoice,{zelleEmail='glimmergroveacademy@gmail.com',schoolPhone='512-200-5002'}={}) {
  const snapshot=invoice.snapshot || {},student=snapshot.student || {},parent=snapshot.parent || {},school=snapshot.school || {}
  const number=invoiceNumberLabel(invoice),name=student.name || invoice.student || '',grade=student.grade || invoice.studentGrade || ''
  const visible=invoiceVisibleItems(invoice),lines=visible.length ? visible : [{description:invoice.item || 'Invoice Total',amount:invoice.total || 0}]
  const total=Math.round((invoice.total || 0)*100),paid=Math.round((invoice.paid || 0)*100),subtotal=lines.reduce((sum,line)=>sum+Math.round((line.amount || 0)*100),0)
  const rows=lines.map(line=>`<tr data-invoice-line><td>${escape(invoiceEnglishText(line.description,'Course / Transportation Charge'))}</td><td>${escape(invoiceEnglishText(line.billingPeriod || invoice.periodLabel || 'Full Semester','Full Semester'))}</td><td>${money(Math.round((line.amount || 0)*100))}</td></tr>`).join('')
  const adjustment=total-subtotal
  const meta=[['Invoice #',number],['Date',invoice.issuedOn || 'Not recorded'],['Student Name',name],['Grade',invoiceEnglishGrade(grade)],
    ['Email',parent.email || invoice.parentEmail || 'Not provided'],['Phone',parent.phone || invoice.parentPhone || 'Not provided'],['Due Date',invoice.due || 'Not set']]
  if(student.studentNumber)meta.splice(3,0,['Student ID',student.studentNumber])
  if(invoice.versionNumber)meta.splice(1,0,['Version',invoice.versionNumber])
  return `<div class="invoice-paper invoice-template"><img class="invoice-watermark" src="/glimmerlogo.png" alt="" aria-hidden="true"><div class="invoice-document-content"><header class="invoice-document-header"><div><h1>${escape(invoiceEnglishText(school.name || 'Glimmer Grove Academy','Glimmer Grove Academy'))}</h1><p class="invoice-school-address">${escape(school.address || invoiceSchoolAddress)}</p></div><div class="invoice-heading"><h2>INVOICE</h2>${snapshot.show_ein && school.ein ? `<p class="invoice-ein">EIN: ${escape(school.ein)}</p>` : ''}<span>${escape(invoiceEnglishStatus(invoice.status))}</span></div></header>
    <dl class="invoice-document-meta">${meta.map(([label,value])=>`<dt>${label}</dt><dd>${escape(value)}</dd>`).join('')}</dl>
    <table class="invoice-document-table"><colgroup><col style="width:56%"><col style="width:24%"><col style="width:20%"></colgroup><thead><tr><th>Description</th><th>Billing Period</th><th>Amount ($)</th></tr></thead><tbody>${rows}${adjustment ? `<tr><td>Discounts, Credits and Other Adjustments</td><td>This Invoice</td><td>${money(adjustment)}</td></tr>` : ''}</tbody><tfoot><tr><th colspan="2">Total</th><td>${money(total)}</td></tr><tr><th colspan="2">Paid</th><td>${money(paid)}</td></tr><tr class="invoice-balance-row"><th colspan="2">Total Due</th><td>${money(invoice.status==='void' ? 0 : Math.max(0,total-paid))}</td></tr></tfoot></table>
    <dl class="invoice-document-payment"><dt>Payment Method</dt><dd>Zelle: ${escape(school.zelle || zelleEmail)}</dd><dt>Payment Memo</dt><dd>Please include the student name and invoice number: ${escape(name)} - ${escape(number)}</dd><dt>School Phone</dt><dd>${escape(school.phone || schoolPhone)}</dd></dl>
    ${invoice.billingNotes ? `<p class="invoice-document-notes"><strong>Notes: </strong>${escape(invoiceEnglishText(invoice.billingNotes,'Please contact the school for additional billing details.'))}</p>` : ''}<footer><p>Thank you for choosing Glimmer Grove Academy!</p></footer></div></div>`
}
