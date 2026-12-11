import {compareInvoiceTime} from './invoiceVersions.js'

export function transactionPaymentStatus(invoice) {
 if(['void','draft'].includes(invoice.status))return invoice.status
 if(invoice.status==='paid' || Number(invoice.paid || 0)>=Number(invoice.total || 0))return 'paid'
 return Number(invoice.paid || 0)>0?'partial':'unpaid'
}
export function recentTransactionPage(invoices,{termId,query='',status='all',page=0}={}) {
 const normalize=value=>String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'')
 const search=normalize(query)
 const filtered=invoices.filter(invoice=>invoice.termId===termId && invoice.paymentVersionId
   && (!search || normalize(invoice.student).includes(search)) && (status==='all' || transactionPaymentStatus(invoice)===status)).sort(compareInvoiceTime)
 const pages=Math.max(1,Math.ceil(filtered.length/20)),current=Math.max(0,Math.min(Number(page)||0,pages-1))
 return {items:filtered.slice(current*20,current*20+20),page:current,pages,total:filtered.length}
}
