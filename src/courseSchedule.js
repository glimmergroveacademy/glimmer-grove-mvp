export const weekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

const englishWeekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function parseWeekdays(value = '') {
  const values = (Array.isArray(value) ? value : [value])
    .flatMap((day) => String(day).split(/[\s,，、;；/|]+/))
    .map((day) => day.toLowerCase())
  return weekdayLabels.filter((day, index) => [
    day, englishWeekdays[index].toLowerCase(), `星期${'一二三四五六日'[index]}`,
    ...(index === 6 ? ['周天', '星期天'] : [])
  ].some((alias) => values.includes(alias)))
}

export function formatCourseSchedule(course = {}) {
  const days = parseWeekdays(course.weekday).join('、')
  const startsAt = (course.startsAt || course.starts_at || '').slice(0, 5)
  const endsAt = (course.endsAt || course.ends_at || '').slice(0, 5)
  const hours = [startsAt, endsAt].filter(Boolean).join('–')
  if (days || hours) return [days, hours].filter(Boolean).join(' ')
  if (course.time) return course.time
  if (course.cat === '中文') return '3:45-4:45 PM'
  if (['数学', '美术', '舞蹈', '阅读', '课后班', 'Camp'].includes(course.cat)) return '4:45-5:45 PM'
  return '时间待定'
}
