export function mapInvoiceVersion(row) {
  return {id:row.id,invoiceId:row.invoiceId || row.invoice_id,versionNumber:row.versionNumber || row.version_number,
    isPublished:row.isPublished ?? row.is_published,createdAt:row.createdAt || row.created_at,publishedAt:row.publishedAt || row.published_at,
    total:row.total_cents!=null ? row.total_cents/100 : row.document?.total,status:row.payment_status || row.document?.status,
    ...(row.document ? {document:row.document} : {}),payable:row.payable===true,currentBalance:row.currentBalance ?? null}
}
export function publishedInvoiceModel(version) {
  return {...version.document,versionId:version.id,publishedVersionId:version.id,versionNumber:version.versionNumber,versionCreatedAt:version.createdAt,
    payableVersion:version.payable===true,liveBalance:version.currentBalance}
}
export function latestPublishedInvoices(versions) {
  const latest=new Map()
  for(const version of [...versions].sort((a,b)=>b.versionNumber-a.versionNumber)) if(version.isPublished && version.document && !latest.has(version.invoiceId)) latest.set(version.invoiceId,publishedInvoiceModel(version))
  return [...latest.values()]
}
export function snapshotInvoiceDocument(invoice) {
  const keys=['id','number','issuedOn','due','termId','studentId','parentId','parent','parentEmail','parentPhone','student','studentGrade','item','total','paid','credit','status','revision','invoiceType','periodKey','applicationId','applicationIds','transportRequestIds','items','billingNotes','snapshot']
  return JSON.parse(JSON.stringify(Object.fromEntries(keys.filter(key=>invoice[key]!==undefined).map(key=>[key,invoice[key]]))))
}
export function versionMatchesInvoice(version,invoice) {
  const terms=value=>{const {paid,status,credit,total,...rest}=snapshotInvoiceDocument(value);return JSON.stringify(rest)}
  return terms(version.document)===terms(invoice)
}
