export function mapInvoiceVersion(row) {
  return {id:row.id,invoiceId:row.invoiceId || row.invoice_id,versionNumber:row.versionNumber || row.version_number,
    isPublished:row.isPublished ?? row.is_published,createdAt:row.createdAt || row.created_at,publishedAt:row.publishedAt || row.published_at,
    total:row.total_cents!=null ? row.total_cents/100 : row.document?.total,status:row.payment_status || row.document?.status,
    billingMonth:row.billingMonth || row.billing_month || '',isCamp:row.isCamp ?? row.is_camp ?? false,
    firstPublishedAt:row.firstPublishedAt || row.first_published_at || null,deletedAt:row.deletedAt || row.deleted_at || null,
    ...(row.document ? {document:row.document} : {}),isPaymentVersion:row.isPaymentVersion===true,documentRevision:Number(row.documentRevision || row.document?.revision || 0),payable:row.payable===true,currentBalance:row.currentBalance ?? null}
}
export function publishedInvoiceModel(version) {
  return {...version.document,versionId:version.id,publishedVersionId:version.id,versionNumber:version.versionNumber,versionCreatedAt:version.createdAt,
    billingMonth:version.billingMonth,isPaymentVersion:version.isPaymentVersion===true || version.payable===true,payableVersion:version.payable===true,liveBalance:version.currentBalance}
}
export const invoiceMonth = invoice => String(invoice?.billingMonth || invoice?.periodKey || invoice?.issuedOn || invoice?.createdAt || '').slice(0,7)
export const compareInvoiceTime = (a,b) => invoiceMonth(b).localeCompare(invoiceMonth(a)) || String(b.createdAt || b.versionCreatedAt || b.issuedOn || '').localeCompare(String(a.createdAt || a.versionCreatedAt || a.issuedOn || '')) || (b.versionNumber || 0)-(a.versionNumber || 0) || String(a.id || '').localeCompare(String(b.id || ''))
// One ledger view per invoice: prefer the explicitly chosen payment document,
// while the full published version list remains available for downloads.
export function latestPublishedInvoices(versions) {
  const latest=new Map()
  for(const version of [...versions].sort((a,b)=>b.versionNumber-a.versionNumber)) if(version.isPublished && !version.deletedAt && version.document && (!latest.has(version.invoiceId) || (version.isPaymentVersion || version.payable) && !latest.get(version.invoiceId).isPaymentVersion)) latest.set(version.invoiceId,publishedInvoiceModel(version))
  return [...latest.values()].sort(compareInvoiceTime)
}
export function snapshotInvoiceDocument(invoice) {
  const keys=['id','number','issuedOn','due','termId','studentId','parentId','parent','parentEmail','parentPhone','student','studentGrade','item','total','paid','credit','status','revision','invoiceType','periodKey','applicationId','applicationIds','transportRequestIds','items','billingNotes','snapshot']
  return JSON.parse(JSON.stringify(Object.fromEntries(keys.filter(key=>invoice[key]!==undefined).map(key=>[key,invoice[key]]))))
}
export function versionMatchesInvoice(version,invoice) {
  const terms=value=>{const {paid,status,...rest}=snapshotInvoiceDocument(value);return JSON.stringify(rest)}
  return terms(version.document)===terms(invoice)
}
