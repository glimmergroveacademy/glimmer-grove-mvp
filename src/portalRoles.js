export function accountRoles(profile = {}) {
  const roles = Array.isArray(profile.roles) ? profile.roles : profile.role === 'teacher' ? ['teacher', 'parent'] : [profile.role || 'parent']
  return [...new Set(roles.filter((role) => ['parent', 'teacher', 'admin'].includes(role)))]
}

export function parentViewData(data, userId) {
  return {
    ...data,
    profiles: data.profiles.filter((item) => item.id === userId),
    students: data.students.filter((item) => item.parent_id === userId),
    applications: data.applications.filter((item) => item.parent_id === userId),
    invoices: data.invoices.filter((item) => item.parent_id === userId),
    payments: data.payments.filter((item) => item.invoices?.parent_id === userId),
    enrollments: data.enrollments.filter((item) => item.students?.parent_id === userId),
    transportRequests: data.transportRequests.filter((item) => item.parent_id === userId),
    portalMessages: data.portalMessages.filter((item) => item.parent_id === userId)
  }
}
