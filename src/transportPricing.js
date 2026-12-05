import { schoolLogoFor } from './schoolLogos.js'

const schoolKey=name=>schoolLogoFor(name)?.id || String(name || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
export function resolveTransportDestination(destinations,termId,schoolName,destinationId='') {
  const current=destinations.filter(item=>item.term_id===termId)
  if(destinationId) return current.find(item=>item.id===destinationId) || null
  const key=schoolKey(schoolName)
  return key ? current.find(item=>schoolKey(item.school_name)===key) || null : null
}

export function transportPricing(request = {}) {
  const semester = request.semesterFee ?? (request.semester_fee_cents == null ? null : request.semester_fee_cents / 100)
  const monthly = request.monthlyFee ?? (request.monthly_fee_cents == null ? null : request.monthly_fee_cents / 100)
  if (semester != null) return { semester: Number(semester), monthly: monthly == null ? null : Number(monthly) }
  const note = request.scheduleNote || request.schedule_note || ''
  return {
    semester: Number(note.match(/\$(\d+(?:\.\d+)?)\s*Full Semester/i)?.[1] || 0),
    monthly: note.match(/\$(\d+(?:\.\d+)?)\s*per Month/i) ? Number(note.match(/\$(\d+(?:\.\d+)?)\s*per Month/i)[1]) : null
  }
}

export function transportCharge(request, plan) {
  const price = transportPricing(request)
  return plan === 'monthly' && price.monthly != null ? price.monthly : price.semester
}
