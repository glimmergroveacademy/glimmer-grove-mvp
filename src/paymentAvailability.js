export const approvedApplicationStates=new Set(['accepted','payment_open','invoiced','paid','enrolled'])

export function invoicePaymentEnabled(invoice,versions=[]) {
 if(!invoice || !['unpaid','partial'].includes(invoice.status))return false
 const balance=invoice.liveBalance ?? (invoice.total || 0)-(invoice.paid || 0)
 if(!(balance>0))return false
 // Parent models come from the server's publication/permission checked RPC.
 if(typeof invoice.payableVersion==='boolean')return invoice.payableVersion && invoice.isPaymentVersion===true
 const selected=versions.find(version=>version.id===invoice.paymentVersionId && version.invoiceId===invoice.id)
 return Boolean(selected?.isPublished && !selected.deletedAt)
}

export function applicationPaymentEnabled(application,invoice,versions=[]) {
 return Boolean(application && !application.droppedAt && !application.supersededAt && approvedApplicationStates.has(application.status) && invoicePaymentEnabled(invoice,versions))
}
