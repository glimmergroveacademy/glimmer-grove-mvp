export const parentPermissionLabels = { view: '仅查看', pay: '查看并缴费', manage: '共同管理' }
export const parentCanEdit = permission => permission === 'manage'
export const parentCanPay = permission => ['pay','manage'].includes(permission)
export const parentPermissionLabel = permission => parentPermissionLabels[permission] || parentPermissionLabels.view
export function childPermission(student, userId, permissions = {}) {
  if (student?.parentId && student.parentId === userId) return 'manage'
  return parentPermissionLabels[permissions[student?.id]] ? permissions[student.id] : 'view'
}
