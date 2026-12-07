import { gradeLabel,statusLabel } from './uiLabels.js'

const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char])
const money = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100)

export function invoicePaper(invoice,{zelleEmail='glimmergroveacademy@gmail.com',schoolPhone='512-200-5002'}={}) {
  const snapshot=invoice.snapshot || {},student=snapshot.student || {},parent=snapshot.parent || {},school=snapshot.school || {}
  const number=invoice.number || invoice.id,name=student.name || invoice.student || '',grade=student.grade || invoice.studentGrade || ''
  const lines=invoice.items?.length ? invoice.items : [{description:invoice.item || '账单总额',amount:invoice.total || 0}]
  const total=Math.round((invoice.total || 0)*100),paid=Math.round((invoice.paid || 0)*100),subtotal=lines.reduce((sum,line)=>sum+Math.round((line.amount || 0)*100),0)
  const rows=lines.map(line=>`<tr data-invoice-line><td>${escape(line.description)}</td><td>${escape(line.billingPeriod || invoice.periodLabel || '整学期')}</td><td>${money(Math.round((line.amount || 0)*100))}</td></tr>`).join('')
  const adjustment=total-subtotal
  const meta=[['账单编号 / Invoice #',number],['开单日期 / Date',invoice.issuedOn || '未记录'],['学生姓名 / Student',name],['年级 / Grade',gradeLabel(grade)],
    ['家长邮箱 / Email',parent.email || invoice.parentEmail || '未填写'],['家长电话 / Phone',parent.phone || invoice.parentPhone || '未填写'],['付款截止 / Due date',invoice.due || '未设置']]
  return `<div class="invoice-paper invoice-template"><img class="invoice-watermark" src="/glimmerlogo.png" alt="" aria-hidden="true"><div class="invoice-document-content"><header class="invoice-document-header"><div><h1>${escape(school.chinese_name || '拾光中文学校')}</h1><p>${escape(school.name || 'Glimmer Grove Academy')}</p></div><div><h2>账单 / INVOICE</h2><span>${escape(statusLabel(invoice.status))}</span></div></header>
    <dl class="invoice-document-meta">${meta.map(([label,value])=>`<dt>${label}</dt><dd>${escape(value)}</dd>`).join('')}</dl>
    <table class="invoice-document-table"><colgroup><col style="width:56%"><col style="width:24%"><col style="width:20%"></colgroup><thead><tr><th>收费项目 / Description</th><th>账期 / Billing Period</th><th>金额 / Amount</th></tr></thead><tbody>${rows}${adjustment ? `<tr><td>折扣、抵扣及其他调整</td><td>本账单</td><td>${money(adjustment)}</td></tr>` : ''}</tbody><tfoot><tr><th colspan="2">账单总额 / Total</th><td>${money(total)}</td></tr><tr><th colspan="2">已付款 / Paid</th><td>${money(paid)}</td></tr><tr class="invoice-balance-row"><th colspan="2">待付金额 / Total Due</th><td>${money(invoice.status==='void' ? 0 : Math.max(0,total-paid))}</td></tr></tfoot></table>
    <dl class="invoice-document-payment"><dt>付款方式</dt><dd>Zelle: ${escape(school.zelle || zelleEmail)}</dd><dt>付款备注</dt><dd>请填写学生姓名和账单编号：${escape(name)} · ${escape(number)}</dd><dt>学校电话</dt><dd>${escape(school.phone || schoolPhone)}</dd></dl>
    ${invoice.billingNotes ? `<p class="invoice-document-notes"><strong>账单备注：</strong>${escape(invoice.billingNotes)}</p>` : ''}<footer><p>感谢您选择拾光中文学校！</p><span>Thank you for choosing Glimmer Grove Academy!</span></footer></div></div>`
}
