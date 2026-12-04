const gradeRank = (grade) => {
  const value = String(grade).trim().toLowerCase()
  if (/^(pre[ -]?k|preschool)$/.test(value)) return -2
  if (/^(kindergarten|k)$/.test(value)) return -1
  const match = value.match(/^(?:grade\s*)?(\d+)$/)
  return match ? Number(match[1]) : Infinity
}

export function compareCourseGrades(left, right) {
  const ranks = (grades) => grades.map(gradeRank).sort((a, b) => a - b)
  const a = ranks(left), b = ranks(right)
  for (let index = 0; index < Math.max(a.length, b.length, 1); index++) {
    const x = a[index] ?? Infinity, y = b[index] ?? Infinity
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

const subject = (course) => {
  const category = String(course.cat || course.category || '').trim().toLowerCase()
  return ({ '中文': '中文', chinese: '中文', '数学': '数学', math: '数学', '阅读': '阅读', reading: '阅读' })[category] || ''
}

export function createCourseComparator(courses, { sort = 'default', titleOf, gradesOf }) {
  const positions = new Map(courses.map((course, index) => [course.id, index]))
  const anchors = new Map()
  for (const course of courses) {
    const key = subject(course)
    if (key && !anchors.has(key)) anchors.set(key, positions.get(course.id))
  }
  const names = (a, b) => titleOf(a).localeCompare(titleOf(b), 'zh-CN', { numeric: true })
  const grades = (a, b) => compareCourseGrades(gradesOf(a), gradesOf(b))
  return (a, b) => {
    const sa = subject(a), sb = subject(b)
    if ((sa === '中文') !== (sb === '中文')) return sa === '中文' ? -1 : 1
    // Chinese always keeps its own ascending grade order, including reverse sorts.
    if (sa === '中文') return grades(a, b) || names(a, b)
    const direction = sort.endsWith('desc') ? -1 : 1
    if (sort === 'default') {
      const position = (course, key) => key ? anchors.get(key) : positions.get(course.id)
      return position(a, sa) - position(b, sb) || (sa && sa === sb ? grades(a, b) : 0) || positions.get(a.id) - positions.get(b.id)
    }
    if (sort.startsWith('grade')) return direction * (grades(a, b) || names(a, b))
    // Keep math and reading together so titles do not override their grade order.
    const key = (course, category) => category || titleOf(course)
    return direction * (key(a, sa).localeCompare(key(b, sb), 'zh-CN', { numeric: true }) || grades(a, b) || names(a, b))
  }
}
