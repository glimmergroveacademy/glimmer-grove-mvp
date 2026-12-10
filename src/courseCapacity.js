export function parseCourseCapacity(value) {
  const text=String(value ?? '').trim(),capacity=Number(text)
  if(!/^\d+$/.test(text) || !Number.isSafeInteger(capacity) || capacity<1 || capacity>2147483647) throw new Error('课程总名额须为大于 0 的整数')
  return capacity
}

// Approved applications reserve seats before payment. An active enrollment for
// the same student uses that same seat, rather than consuming another one.
export function courseCapacity(course,applications=[],enrollments=[]) {
  const capacity=Math.max(0,Number(course.capacity ?? 12) || 0)
  const sameTerm=item=>!course.termId || !item.termId || item.termId===course.termId
  const enrolledIds=new Set(enrollments.filter(item=>item.courseId===course.id && sameTerm(item) && item.status==='active' && !item.droppedAt).map(item=>item.studentId).filter(Boolean))
  const approvedIds=new Set(applications.filter(item=>item.courseIds?.includes(course.id) && sameTerm(item) && !item.supersededAt && !item.droppedAt && ['accepted','payment_open','invoiced','paid','enrolled'].includes(item.status)).map(item=>item.studentId).filter(Boolean))
  const occupiedIds=new Set([...approvedIds,...enrolledIds])
  return {capacity,occupied:occupiedIds.size,enrolled:enrolledIds.size,reserved:[...approvedIds].filter(id=>!enrolledIds.has(id)).length,
    remaining:Math.max(0,capacity-occupiedIds.size),percent:capacity?Math.min(100,occupiedIds.size/capacity*100):0,overCapacity:Math.max(0,occupiedIds.size-capacity)}
}
