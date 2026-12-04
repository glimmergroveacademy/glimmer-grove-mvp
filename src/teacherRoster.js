export function teacherRosterEnrollments(teacher, courses, enrollments) {
  if (!teacher?.active) return []
  const courseIds = new Set(courses.filter((course) =>
    (course.teacherId || course.teacher_id) === teacher.id
    && !course.deletedAt && !course.deleted_at && course.status !== 'deleted'
  ).map((course) => course.id))
  return enrollments.filter((enrollment) => enrollment.status === 'active'
    && courseIds.has(enrollment.courseId || enrollment.course_id))
}

export function rosterStudentCount(enrollments) {
  return new Set(enrollments.map((enrollment) => enrollment.studentId || enrollment.student_id || enrollment.id)).size
}
