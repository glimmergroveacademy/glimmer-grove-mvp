// Submitted and waitlisted applications count immediately; this is independent
// of the separate seat-capacity calculation, which counts school approvals.
export function courseApplicantCounts(course,applications=[],students=[]) {
 const people=new Map(),deleted=new Set(students.filter(s=>s.deletedAt || s.deleted_at).map(s=>s.id))
 for(const app of applications) {
   if(!app.studentId || deleted.has(app.studentId) || app.supersededAt || app.droppedAt || ['declined','withdrawn'].includes(app.status))continue
   if(!app.courseIds?.includes(course.id) || course.termId && app.termId!==course.termId)continue
   const registering=!app.isTrial || Boolean(app.trialConfirmedAt)
   people.set(app.studentId,people.get(app.studentId)===true || registering)
 }
 return {registration:[...people.values()].filter(Boolean).length,trial:[...people.values()].filter(value=>!value).length}
}
