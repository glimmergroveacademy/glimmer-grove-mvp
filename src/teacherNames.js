export function teacherDisplayName(teacher, role, fallback = '老师') {
  const fullName = teacher?.full_name?.trim() || fallback?.trim() || '老师'
  return role === 'parent' ? teacher?.preferred_name?.trim() || fullName : fullName
}

export function teacherForCourse(teachers, course) {
  const teacherId = course?.teacherId || course?.teacher_id
  if (teacherId) return teachers.find((teacher) => teacher.id === teacherId)
  const legacyName = course?.teacher || course?.teacher_name
  const matches = teachers.filter((teacher) => teacher.full_name === legacyName)
  return matches.length === 1 ? matches[0] : undefined
}

export function teacherSenderDisplayName(teachers, { senderId, senderName }, role) {
  const matches = teachers.filter((teacher) => senderId
    ? teacher.profile_id === senderId
    : teacher.full_name === senderName)
  return teacherDisplayName(matches.length === 1 ? matches[0] : undefined, role, senderName)
}
