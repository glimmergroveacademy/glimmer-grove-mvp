import {invoiceMonth} from './invoiceVersions.js'

const outstanding=invoice=>Math.max(0,invoice.liveBalance ?? (invoice.total || 0)-(invoice.paid || 0))
export function parentBillingOverview(invoices,renewals,nextMonth,canPay=()=>true) {
 const current=invoices.filter(invoice=>invoice.isPaymentVersion && !['void','draft'].includes(invoice.status))
 const payable=current.filter(invoice=>invoice.payableVersion===true && outstanding(invoice)>0 && canPay(invoice))
 const expectedPending=renewals.reduce((sum,group)=>sum+group.renewalLines.reduce((n,line)=>n+line.amount_cents,0),0)
 const expectedPublished=current.filter(invoice=>invoiceMonth(invoice)===nextMonth).reduce((sum,invoice)=>sum+Math.round(outstanding(invoice)*100),0)
 return {payable,balance:payable.reduce((sum,invoice)=>sum+Math.round(outstanding(invoice)*100),0)/100,nextExpected:(expectedPending+expectedPublished)/100}
}
