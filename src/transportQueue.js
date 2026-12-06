export function transportWaitlistPositions(requests, students = []) {
  const deleted = new Set(students.filter(item => item.deletedAt).map(item => item.id))
  const positions = {}, counts = new Map()
  requests.filter(item => item.status === 'waitlisted' && !item.supersededAt && !deleted.has(item.studentId))
    .sort((a, b) => (a.waitlistedAt || '').localeCompare(b.waitlistedAt || '') || a.id.localeCompare(b.id))
    .forEach(item => {
      const key = JSON.stringify([item.termId || '', (item.schoolName || '').trim().toLowerCase()])
      const position = (counts.get(key) || 0) + 1
      counts.set(key, position)
      positions[item.id] = position
    })
  return positions
}

export function compareTransportRequests(a, b, positions = {}) {
  const priority = item => ['approved', 'active'].includes(item.status) ? 0 : item.status === 'waitlisted' ? 1 : item.status === 'pending' ? 2 : 3
  return priority(a) - priority(b)
    || (a.schoolName || '').localeCompare(b.schoolName || '')
    || (a.status === 'waitlisted' && b.status === 'waitlisted' ? (positions[a.id] ?? Infinity) - (positions[b.id] ?? Infinity) : 0)
    || (a.student || '').localeCompare(b.student || '') || a.id.localeCompare(b.id)
}

export function transportRequestLabel(request, { paid = false, position = null } = {}) {
  if(['approved','active'].includes(request.status)) return paid ? '已付款' : '已预留'
  if(request.status==='cancelled') return request.cancelledAfterPayment ? '付款后取消' : '已取消'
  if(request.status==='waitlisted') return position>0 ? `候补第 ${position} 位` : '候补（名次暂无法读取）'
  return ({pending:'待审批',declined:'已拒绝',completed:'已完成',withdrawn:'已撤回'})[request.status] || request.status
}
