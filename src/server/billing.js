import { createClient } from '@supabase/supabase-js'

export function billingClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key || !secret) throw new Error('Payment server is not configured')
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  return { auth: createClient(url, key, options), db: createClient(url, secret, options) }
}

export async function authenticatedUser(request, auth) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return null
  const { data, error } = await auth.auth.getUser(token)
  return error ? null : data.user
}

export async function sharedInvoiceAccess(db, invoiceId, userId) {
  const { data, error } = await db.rpc('invoice_payment_access_for', { p_invoice: invoiceId, p_parent: userId })
  if (error) throw new Error('暂时无法核对账单共享权限，请稍后重试')
  return data === true
}

export function invoiceAmountDue(invoice, userId, applicationStatus, verifiedAccess = false) {
  if (!invoice || !verifiedAccess) throw new Error('Invoice unavailable or no published payment version')
  if (!['unpaid', 'partial'].includes(invoice.status)) throw new Error('Invoice is not payable')
  const historicBalance=verifiedAccess && applicationStatus==='withdrawn' && (invoice.generation_key || invoice.applications?.dropped_at)
  if (invoice.application_id && !['accepted','payment_open', 'invoiced', 'paid', 'enrolled'].includes(applicationStatus) && !historicBalance) throw new Error('Application is not approved')
  const amount = invoice.total_cents - invoice.paid_cents
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invoice has no amount due')
  return amount
}

export async function assertInvoiceCoursesActive(db, invoice) {
  const courses = []
  const applicationIds=new Set([invoice.application_id].filter(Boolean))
  if(invoice.generation_key) {
    const {data,error}=await db.from('invoice_items').select('application_id').eq('invoice_id',invoice.id)
    if(error) throw new Error('暂时无法核验合并账单项目，请稍后重试')
    for(const item of data || []) if(item.application_id) applicationIds.add(item.application_id)
  }
  if (applicationIds.size) {
    const query=db.from('application_course_choices').select('courses(deleted_at,status)')
    const { data, error } = await (invoice.generation_key ? query.in('application_id',[...applicationIds]) : query.eq('application_id',invoice.application_id))
    if (error) throw new Error('暂时无法核验课程状态，请稍后重试')
    courses.push(...(data || []).map((choice) => choice.courses))
  }
  if (invoice.enrollment_id) {
    const { data, error } = await db.from('enrollments').select('courses(deleted_at,status)').eq('id', invoice.enrollment_id).maybeSingle()
    if (error) throw new Error('暂时无法核验课程状态，请稍后重试')
    if (data) courses.push(data.courses)
  }
  if (courses.some((course) => !course || course.deleted_at || course.status === 'deleted')) {
    throw new Error('相关课程已标记为已删除，付款操作已关闭')
  }
}
