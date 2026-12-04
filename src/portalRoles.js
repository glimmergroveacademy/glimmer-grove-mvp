export function accountRoles(profile = {}) {
  const roles = Array.isArray(profile.roles) ? profile.roles : profile.role === 'teacher' ? ['teacher', 'parent'] : [profile.role || 'parent']
  return [...new Set(roles.filter((role) => ['parent', 'teacher', 'admin'].includes(role)))]
}

export function parentViewData(data, userId, sharedStudentIds = []) {
  const studentIds = new Set([...data.students.filter(item => item.parent_id === userId).map(item => item.id), ...sharedStudentIds])
  return {
    ...data,
    profiles: data.profiles.filter((item) => item.id === userId),
    students: data.students.filter((item) => studentIds.has(item.id)),
    applications: data.applications.filter((item) => studentIds.has(item.student_id) || item.parent_id === userId),
    invoices: data.invoices.filter((item) => studentIds.has(item.student_id) || item.parent_id === userId),
    payments: data.payments.filter((item) => data.invoices.some(invoice => invoice.id === item.invoice_id && studentIds.has(invoice.student_id)) || item.invoices?.parent_id === userId),
    enrollments: data.enrollments.filter((item) => studentIds.has(item.student_id) || item.students?.parent_id === userId),
    transportRequests: data.transportRequests.filter((item) => studentIds.has(item.student_id) || item.parent_id === userId),
    portalMessages: data.portalMessages.filter((item) => item.parent_id === userId)
  }
}
