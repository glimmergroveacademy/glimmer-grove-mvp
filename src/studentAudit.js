export const studentStampLabels = {
  profile_created:'新建资料',profile_updated:'更新资料',profile_deleted:'删除空档案',
  term_reviewed:'确认学期资料',baseline:'既有资料基线',review_imported:'历史确认记录'
}
const fieldLabels={student_number:'学号',full_name:'姓名',grade:'年级',elementary_school:'学校',allergies:'过敏信息',pediatrician_name:'儿医／诊所',pediatrician_phone:'儿医电话',emergency_contacts:'紧急联系人',emergency_contact_name:'紧急联系人',emergency_contact_phone:'紧急联系人',emergency_contact_relationship:'紧急联系人',notes:'注意事项',birthdate:'生日',bus_service:'接送意向',parent_id:'档案所属家长',deleted_at:'删除标记',deleted_by:'删除标记'}
export function studentStampChanges(fields=[]) {
  return [...new Set(fields.map(field=>fieldLabels[field] || '其他资料'))].join('、') || '无字段变更'
}
export function formatStudentStampTime(value) {
  if(!value || !Number.isFinite(new Date(value).getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value))
}
export function transportSchoolNames(requests=[]) {
  const names=[...new Set(requests.map(request=>(request.schoolName || request.school_name || '').trim()).filter(Boolean))]
  return names.join('、') || (requests.length ? '学校待填' : '未申请')
}
