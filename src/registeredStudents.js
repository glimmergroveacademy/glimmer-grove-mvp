const approvedStatuses=new Set(['accepted','payment_open','invoiced','paid','enrolled'])
const ordinaryCourse=course=>course && String(course.cat || course.category || '').trim().toLowerCase()!=='camp' && !course.deletedAt && !course.deleted_at && course.status!=='deleted'
const invoiceApplications=invoice=>new Set([invoice.applicationId,...(invoice.applicationIds || []),...(invoice.items || []).flatMap(item=>[item.applicationId,item.source?.source_kind==='application'?item.source.source_id:null])].filter(Boolean))

// Read the live invoice ledger, not published PDF versions: a partial payment
// on a mixed course invoice qualifies; a payment on bus/Camp alone does not.
export function paidCourseRegistrations({termId,courses=[],applications=[],enrollments=[],invoices=[]}) {
  if(!termId)return []
  const catalog=new Map(courses.filter(ordinaryCourse).map(course=>[course.id,course]))
  const paid=invoices.filter(invoice=>!['void','draft'].includes(invoice.status) && (!invoice.termId || invoice.termId===termId) && (['paid','partial'].includes(invoice.status) || Number(invoice.paid || 0)+Number(invoice.credit || 0)>0)).map(invoice=>({invoice,apps:invoiceApplications(invoice)}))
  const forStudent=(invoice,id)=>!invoice.studentId || invoice.studentId===id
  const pairs=new Map()
  const add=(studentId,courseId)=>pairs.set(studentId+':'+courseId,{studentId,courseId})
  for(const app of applications) {
    if(!app.studentId || app.supersededAt || app.droppedAt || !approvedStatuses.has(app.status) || app.termId && app.termId!==termId)continue
    if(!paid.some(({invoice,apps})=>forStudent(invoice,app.studentId) && apps.has(app.id)))continue
    for(const courseId of app.courseIds || []) {
      const course=catalog.get(courseId)
      if(course && (!course.termId || course.termId===termId) && (app.termId===termId || course.termId===termId))add(app.studentId,courseId)
    }
  }
  for(const enrollment of enrollments) {
    const course=catalog.get(enrollment.courseId)
    if(!course || !enrollment.studentId || enrollment.status!=='active' || enrollment.droppedAt || enrollment.termId && enrollment.termId!==termId || course.termId && course.termId!==termId)continue
    if(enrollment.termId!==termId && course.termId!==termId)continue
    const app=applications.find(app=>app.id===enrollment.applicationId)
    if(app && (app.supersededAt || app.droppedAt || ['withdrawn','declined'].includes(app.status)))continue
    if(paid.some(({invoice,apps})=>forStudent(invoice,enrollment.studentId) && (invoice.enrollmentId===enrollment.id || enrollment.applicationId && apps.has(enrollment.applicationId))))add(enrollment.studentId,enrollment.courseId)
  }
  return [...pairs.values()]
}

export function paidTransportStudentIds({termId,requests=[],invoices=[]}) {
  if(!termId)return new Set()
  const paid=invoices.filter(invoice=>!['void','draft'].includes(invoice.status) && (!invoice.termId || invoice.termId===termId) && (['paid','partial'].includes(invoice.status) || Number(invoice.paid || 0)+Number(invoice.credit || 0)>0))
  return new Set(requests.filter(request=>request.studentId && request.termId===termId && !request.supersededAt && !request.cancelledAt && ['approved','active'].includes(request.status) && (
    request.paymentState?.paid===true || request.paymentState?.has_payment===true || paid.some(invoice=>(!invoice.studentId || invoice.studentId===request.studentId) && (
      invoice.transportRequestId===request.id || invoice.transportRequestIds?.includes(request.id) || invoice.items?.some(item=>item.transportRequestId===request.id || item.source?.source_kind==='transport' && item.source.source_id===request.id)
    ))
  )).map(request=>request.studentId))
}
