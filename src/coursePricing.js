export function coursePricing(course = {}, months = course.billingMonths || course.terms?.billing_months || 4.5) {
  const semester = course.semesterTuition ?? (course.semester_tuition_cents == null ? null : course.semester_tuition_cents / 100)
  if (semester != null) {
    const monthly = Object.hasOwn(course, 'monthlyTuition')
      ? course.monthlyTuition
      : course.monthly_tuition_cents == null ? null : course.monthly_tuition_cents / 100
    return { semester: Number(semester), monthly: monthly == null ? null : Number(monthly) }
  }
  // Legacy Chinese courses stored monthly tuition; other courses stored semester tuition.
  const price = Number(course.price ?? (course.tuition_cents || 0) / 100)
  const legacyMonthly = (course.cat || course.category) === '中文'
  return { semester: legacyMonthly ? Math.round(price * months * 100) / 100 : price, monthly: legacyMonthly ? price : null }
}

export function parseTuition(semesterValue, monthlyValue) {
  const amount = (value, label, optional = false) => {
    if (value == null || String(value).trim() === '') {
      if (optional) return null
      throw new Error(`请填写${label}`)
    }
    const number = Number(value)
    if (!Number.isFinite(number) || number < 0 || Math.round(number * 100) > 2147483647 || Math.abs(number * 100 - Math.round(number * 100)) > 0.00001) {
      throw new Error(`${label}须为非负金额，最多两位小数`)
    }
    return number
  }
  return { semester: amount(semesterValue, '学费/每学期'), monthly: amount(monthlyValue, '学费/每月', true) }
}

export function courseTuitionCents(course, plan, months) {
  const pricing = coursePricing(course, months)
  return Math.round((plan === 'monthly' && pricing.monthly != null ? pricing.monthly : pricing.semester) * 100)
}
