import { config, isProductionConnected } from './config.js'
import { createClient } from '@supabase/supabase-js'
import { coursePricing, parseTuition, courseTuitionCents } from './coursePricing.js'
import { transportPricing, transportCharge } from './transportPricing.js'
import { parentViewData } from './portalRoles.js'
import { parentProfileValues } from './parentProfile.js'
import { validateHomeworkFiles, validateHomeworkDetails } from './homework.js'
import { validateEmergencyContacts, studentEmergencyContacts } from './emergencyContacts.js'

let client
const REGISTRATION_FEE_CENTS = 5000
const SEMESTER_MONTHS = 4.5

export async function getSupabase() {
  if (!isProductionConnected) return null
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey)
  }
  return client
}

export async function loadPortalData({ role, userId } = {}) {
  const supabase = await getSupabase()
  if (!supabase) return null

  const [{ data: courses }, { data: teachers }, { data: terms }, { data: profiles }, { data: students }, { data: applications }, { data: invoices }, { data: payments }, { data: enrollments }, { data: transportRequests }, { data: portalMessages }, { data: courseMessages }] = await Promise.all([
    supabase.from('courses').select('*, terms(name, season, year, billing_months)').order('created_at'),
    supabase.from('teachers').select('*').order('full_name'),
    supabase.from('terms').select('*').order('starts_on', { ascending: false }),
    supabase.from('profiles').select('id, role, full_name, email, phone, avatar_path, parent_profile_completed_at, emergency_contacts'),
    supabase.from('students').select('*').order('created_at'),
    supabase
      .from('applications')
    .select('*, parent:profiles!applications_parent_id_fkey(id, full_name, email, phone), students(*), application_course_choices(course_id, include_book_fee, courses(*))')
      .order('created_at', { ascending: false }),
    supabase.from('invoices').select('*, invoice_items(*), parent:profiles!invoices_parent_id_fkey(full_name), students(full_name), applications(status)').order('created_at', { ascending: false }),
    supabase.from('payments').select('*, invoices(id, application_id, parent_id, students(full_name))').order('received_at', { ascending: false }),
    supabase.from('enrollments').select('*, students(*), courses(id, title, teacher_id, teacher_name, weekday, starts_at, ends_at)').order('created_at', { ascending: false }),
    supabase.from('transport_requests').select('*, parent:profiles!transport_requests_parent_id_fkey(id, full_name, phone), students(*)').is('superseded_at',null).order('created_at', { ascending: false }),
    supabase.from('portal_messages').select('*, parent:profiles!portal_messages_parent_id_fkey(id, full_name, email), sender:profiles!portal_messages_sender_id_fkey(id, full_name, email, role)').order('created_at'),
    supabase.from('course_messages').select('*, courses(id, title, category, teacher_id), sender:profiles!course_messages_sender_id_fkey(id, full_name, email, role)').order('created_at')
  ])

  const [creditResult, destinationResult, homeworkResult] = await Promise.all([
    supabase.from('family_credit_ledger').select('*').order('created_at', { ascending: false }),
    supabase.from('transport_destinations').select('*').order('school_name'),
    supabase.from('teacher_weekly_updates').select('id,course_id,teacher_id,title,due_on,homework,week_key,published_at,teacher_homework_files(id,file_name,mime_type,size_bytes,status)').eq('status','published').is('deleted_at',null).order('published_at',{ascending:false})
  ])
  const data = { courses: courses || [], teachers: teachers || [], terms: terms || [], profiles: profiles || [], students: students || [], applications: applications || [], invoices: invoices || [], payments: payments || [], enrollments: enrollments || [], transportRequests: transportRequests || [], transportDestinations: destinationResult.data || [], destinationError: destinationResult.error?.message || '', portalMessages: portalMessages || [], courseMessages: courseMessages || [], credits: creditResult.data || [], creditError: creditResult.error?.message || '' }
  data.homework = homeworkResult.data || []
  data.homeworkError = homeworkResult.error ? '作业暂时无法读取，请刷新后重试' : ''
  if (role === 'admin') {
    const {data:overview,error}=await supabase.rpc('admin_student_review_overview')
    data.adminReviewOverview=overview || {reviews:[],latest_updates:[]}
    data.adminReviewError=error ? '资料确认状态暂时无法读取，请刷新重试。' : ''
  }
  if (role !== 'parent') return data
  const reviewTerm = data.terms.find(term => term.status === 'active')
  const [access, permissions, reviews] = await Promise.all([supabase.rpc('my_accessible_student_ids'), supabase.rpc('my_student_permissions'), reviewTerm ? supabase.rpc('my_student_term_review_status',{p_term_id:reviewTerm.id}) : Promise.resolve({data:{}})])
  if (access.error || permissions.error || reviews.error) throw new Error('暂时无法核对孩子共享权限或学期资料确认状态，请刷新后重试')
  const visible = parentViewData(data, userId, access.data || [])
  const courseIds = new Set(visible.enrollments.filter(item => item.status === 'active').map(item => item.course_id))
  const comanagers = await supabase.rpc('my_student_comanager_names')
  return { ...visible, homework: data.homework.filter(item => courseIds.has(item.course_id)), studentPermissions: permissions.data || {}, studentReviews:reviews.data || {}, studentComanagers:comanagers.data || {}, studentComanagerError:comanagers.error ? '共同管理信息暂时无法读取，请刷新重试。' : '' }
}

export async function publishTeacherHomework({ courseId, title, due, files }) {
  const values = validateHomeworkDetails(title,due)
  const selected = validateHomeworkFiles(files)
  const supabase = await getSupabase()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) throw new Error('请先登录老师账号')
  const uploaded = []
  try {
    for (const {file,extension,mimeType} of selected) {
      const path = `${user.id}/${courseId}/${crypto.randomUUID()}.${extension}`
      const body = file.type === mimeType ? file : new Blob([file],{type:mimeType})
      const { error } = await supabase.storage.from('teacher-homework').upload(path,body,{contentType:mimeType,upsert:false})
      if (error) throw error
      uploaded.push({ storage_path:path,file_name:file.name,mime_type:mimeType,size_bytes:file.size })
    }
    const { data, error } = await supabase.rpc('publish_teacher_homework', {p_course_id:courseId,p_title:values.title,p_due_on:values.due,p_files:uploaded})
    if (error) throw error
    return data
  } catch (error) {
    // Cleanup is limited to this user's unreferenced uploads. If publishing
    // committed before a network error, storage policy preserves those files.
    if (uploaded.length) { try { await supabase.storage.from('teacher-homework').remove(uploaded.map(file => file.storage_path)) } catch {} }
    throw error
  }
}

export async function downloadTeacherHomework(fileId) {
  const supabase = await getSupabase()
  const { data:file, error } = await supabase.from('teacher_homework_files').select('storage_path,file_name').eq('id',fileId).eq('status','current').single()
  if (error || !file) throw new Error('此作业无访问权限或已更新，请刷新后重试')
  const { data:blob,error:downloadError } = await supabase.storage.from('teacher-homework').download(file.storage_path)
  if (downloadError) throw new Error('暂时无法下载作业，请重新登录或刷新后重试')
  return {blob,name:file.file_name}
}

export async function sendPortalMessage({ parentId, body, senderRole }) {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('请先登录账号')
  if (!parentId) throw new Error('请选择一个家长对话')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (profileError) throw profileError

  const { data, error } = await supabase
    .from('portal_messages')
    .insert({
      parent_id: profile.role === 'admin' ? parentId : user.id,
      sender_id: user.id,
      sender_role: senderRole || profile.role,
      body
    })
    .select('id')
    .single()
  if (error) throw error
  return data
}

export async function sendCourseMessage({ courseId, body, senderRole }) {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('请先登录账号')
  if (!courseId) throw new Error('请选择一个课程频道')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (profileError) throw profileError

  const { data, error } = await supabase
    .from('course_messages')
    .insert({
      course_id: courseId,
      sender_id: user.id,
      sender_role: senderRole || profile.role,
      body
    })
    .select('id')
    .single()
  if (error) throw error
  return data
}

export async function saveTransportDestination(destination) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.from('transport_destinations').insert(destination).select().single()
  if (error) throw error
  return data
}

export async function saveTransportRequest({ studentId, scheduleNote = '', seatRequirement, destinationId,semesterFeeCents,monthlyFeeCents,replaceId=null,replaceUpdatedAt=null }) {
  if(!destinationId || !Number.isInteger(semesterFeeCents) || semesterFeeCents<0) throw new Error('请重新选择当前学期的接送学校并确认价格')
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('请先登录家长账号')
  const { data, error } = await supabase.rpc('submit_transport_request',{
    p_student_id:studentId,p_destination_id:destinationId,p_seat_requirement:seatRequirement,
    p_schedule_note:scheduleNote,p_semester_fee_cents:semesterFeeCents,p_monthly_fee_cents:monthlyFeeCents ?? null,
    p_replace_id:replaceId,p_replace_updated_at:replaceUpdatedAt
  })
  if (error) throw error
  return data
}

export async function loadStudentProfileStamps(studentId,beforeId=null) {
  let query=(await getSupabase()).from('student_profile_stamps').select('id,student_id,term_id,event_type,actor_name,actor_email,occurred_at,changed_fields').eq('student_id',studentId).order('id',{ascending:false}).limit(21)
  if(beforeId != null) query=query.lt('id',beforeId)
  const {data,error}=await query
  if(error) throw error
  return data || []
}

export async function studentDeletionSummary(studentId) {
  const {data,error}=await (await getSupabase()).rpc('student_deletion_summary',{p_student_id:studentId})
  if (error) throw error
  return data
}

export async function confirmStudentDeletion(studentId,name) {
  const {data,error}=await (await getSupabase()).rpc('confirm_student_deletion',{p_student_id:studentId,p_name:name})
  if (error) throw error
  return data
}

export async function saveStudentProfile({ student, sharedEmails = null }) {
  const supabase = await getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('请先登录家长账号')
  await ensureParentProfile({ user, fullName: user.user_metadata?.full_name, phone: user.user_metadata?.phone })
  const contacts = validateEmergencyContacts(studentEmergencyContacts(student))
  if (!student.pediatrician?.trim() || !student.pediatricianPhone?.trim() || !student.allergies?.trim()) throw new Error('请填写儿医姓名／诊所、儿医联系电话和过敏信息；没有过敏请填写“无”或 None')

  const payload = {
    id: student.id || '',
    full_name: student.fullName,
    grade: student.grade,
    expected_grade_school_year: student.gradeSchoolYear ?? null,
    review_term_id: student.reviewTermId || null,
    confirm_term_review: student.confirmReview === true,
    birthdate: student.birthdate || null,
    elementary_school: student.school || '',
    allergies: student.allergies || '',
    emergency_contact_name: contacts[0].name,
    emergency_contact_relationship: contacts[0].relationship,
    emergency_contact_phone: contacts[0].phone,
    emergency_contacts: contacts,
    pediatrician_name: student.pediatrician || '',
    pediatrician_phone: student.pediatricianPhone || '',
    notes: student.notes || ''
  }

  const { data, error } = await supabase.rpc('save_my_student', { p_student: payload, p_shared_emails: sharedEmails })
  if (error) throw error
  return data
}

export async function updateTransportRequestStatus({ requestId, status }) {
  const supabase = await getSupabase()
  const { data, error } = await supabase
    .from('transport_requests')
    .update({
      status,
      updated_at: new Date().toISOString()
    })
    .eq('id', requestId)
    .select('id, status')
    .single()
  if (error) throw error
  return data
}

export async function saveTeacher({ id, fullName, preferredName, email, phone, wechat, active = true }) {
  if (!email?.trim()) throw new Error('请填写老师邮箱')
  if (!phone?.trim()) throw new Error('请填写老师电话')
  const supabase = await getSupabase()
  const payload = { full_name: fullName, preferred_name: preferredName?.trim() || '', email: email.trim(), phone: phone.trim(), wechat: wechat?.trim() || '', active: Boolean(active) }
  const query = id
    ? supabase.from('teachers').update(payload).eq('id', id)
    : supabase.from('teachers').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function saveMyTeacherProfile({ phone, wechat, preferredName }) {
  if (!phone?.trim()) throw new Error('请填写老师电话')
  const supabase = await getSupabase()
  const { data, error } = await supabase.rpc('update_my_teacher_profile', {
    p_phone: phone.trim(), p_wechat: wechat?.trim() || '', p_preferred_name: preferredName?.trim() || ''
  })
  if (error) throw error
  return data
}

export async function saveTerm(term) {
  const supabase = await getSupabase()
  const payload = {
    name: term.name,
    year: Number(term.year),
    season: term.season,
    status: term.status || 'active',
    starts_on: term.startsOn,
    ends_on: term.endsOn,
    application_open: Boolean(term.applicationOpen),
    payment_open: Boolean(term.paymentOpen),
    billing_months: Number(term.billingMonths || 4.5),
    penalty_cents: Math.round(Number(term.penalty || 0) * 100),
    updated_at: new Date().toISOString()
  }
  if (payload.status === 'active') {
    let closeQuery = supabase
      .from('terms')
      .update({ status: 'closed', updated_at: payload.updated_at })
      .eq('status', 'active')
    if (term.id) closeQuery = closeQuery.neq('id', term.id)
    const { error: closeError } = await closeQuery
    if (closeError) throw closeError
  }
  const query = term.id
    ? supabase.from('terms').update(payload).eq('id', term.id)
    : supabase.from('terms').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function saveCourse(course) {
  const pricing = parseTuition(course.tuition, course.monthlyTuition)
  const supabase = await getSupabase()
  let termId = course.termId
  if (!termId) {
    const { data: term, error: termError } = await supabase
      .from('terms')
      .select('id')
      .eq('status', 'active')
      .order('starts_on', { ascending: false })
      .limit(1)
      .single()
    if (termError) throw termError
    termId = term.id
  }

  const teacher = course.teacherId
    ? await supabase.from('teachers').select('id, full_name').eq('id', course.teacherId).maybeSingle()
    : { data: null, error: null }
  if (teacher.error) throw teacher.error

  if (course.termBillingMonths) {
    const { error: termUpdateError } = await supabase
      .from('terms')
      .update({
        billing_months: Number(course.termBillingMonths || 4.5),
        updated_at: new Date().toISOString()
      })
      .eq('id', termId)
    if (termUpdateError) throw termUpdateError
  }

  const payload = {
    term_id: termId,
    title: course.title,
    category: course.category,
    eligible_grades: course.eligibleGrades || [],
    teacher_id: teacher.data?.id || null,
    teacher_name: teacher.data?.full_name || course.teacherName || 'TBD',
    weekday: course.weekday || '',
    starts_at: course.startsAt || null,
    ends_at: course.endsAt || null,
    location: course.location || '',
    description: course.description || '',
    tuition_cents: Math.round((course.category === '中文' && pricing.monthly != null ? pricing.monthly : pricing.semester) * 100),
    semester_tuition_cents: Math.round(pricing.semester * 100),
    monthly_tuition_cents: pricing.monthly == null ? null : Math.round(pricing.monthly * 100),
    book_fee_cents: Math.round(Number(course.bookFee || 0) * 100),
    capacity: Number(course.capacity || 12),
    status: course.status || 'open',
    updated_at: new Date().toISOString()
  }

  const query = course.id
    ? supabase.from('courses').update(payload).eq('id', course.id)
    : supabase.from('courses').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return data
}

export async function courseDeletionSummary(courseId) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.rpc('course_deletion_summary', { p_course_id: courseId })
  if (error) throw error
  return data
}

export async function confirmCourseDeletion(summary, title) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.rpc('confirm_course_deletion', {
    p_course_id: summary.id, p_title: title,
    p_enrolled_count: summary.enrolledCount, p_applicant_count: summary.applicantCount
  })
  if (error) throw error
  return data
}

export async function withdrawParentRequest(kind,requestId) {
  if(!['course','transport'].includes(kind)) throw new Error('申请类型不正确')
  const {data,error}=await (await getSupabase()).rpc(kind==='course' ? 'withdraw_parent_application' : 'withdraw_parent_transport_request',{p_request_id:requestId})
  if(error) throw error
  return data
}

export async function updateApplicationStatus({ applicationId, status }) {
  const supabase = await getSupabase()
  const now = new Date().toISOString()
  const timestampByStatus = {
    under_review: { review_started_at: now },
    accepted: { decided_at: now },
    waitlisted: { decided_at: now },
    declined: { decided_at: now },
    payment_open: { payment_opened_at: now },
    enrolled: { enrolled_at: now }
  }
  const { data, error } = await supabase
    .from('applications')
    .update({
      status,
      updated_at: now,
      ...(timestampByStatus[status] || {})
    })
    .eq('id', applicationId)
    .select('id, status')
    .single()
  if (error) throw error
  return data
}

export async function updateApplicationAdminNotes({ applicationId, adminNotes }) {
  const supabase = await getSupabase()
  const { data, error } = await supabase
    .from('applications')
    .update({
      admin_notes: adminNotes || '',
      updated_at: new Date().toISOString()
    })
    .eq('id', applicationId)
    .select('id, admin_notes')
    .single()
  if (error) throw error
  return data
}

export async function openPaymentForApplication({ applicationId, paymentPlan = 'semester' }) {
  const supabase = await getSupabase()
  const now = new Date().toISOString()
  const plan = paymentPlan === 'monthly' ? 'monthly' : 'semester'
  const periodKey = plan === 'monthly' ? `${new Date().toISOString().slice(0, 7)}:month-1` : 'full-semester'

  const { data: existingInvoice, error: existingInvoiceError } = await supabase
    .from('invoices')
    .select('id, invoice_items(id)')
    .eq('application_id', applicationId)
    .eq('invoice_type', plan)
    .eq('period_key', periodKey)
    .maybeSingle()
  if (existingInvoiceError) throw existingInvoiceError

  const { data: application, error: applicationError } = await supabase
    .from('applications')
    .select('id, parent_id, student_id, term_id, status, terms(billing_months), application_course_choices(include_book_fee, courses(*))')
    .eq('id', applicationId)
    .single()
  if (applicationError) throw applicationError
  if (!['accepted', 'payment_open', 'invoiced'].includes(application.status)) {
    throw new Error('只有已录取的申请可以开放付款')
  }

  const { data: transportRequests, error: transportError } = await supabase
    .from('transport_requests')
    .select('school_name, schedule_note, status, semester_fee_cents, monthly_fee_cents')
    .eq('student_id', application.student_id)
    .in('status', ['approved', 'active'])
  if (transportError) throw transportError

  const courseChoices = application.application_course_choices || []
  if (courseChoices.some((choice) => choice.courses?.deleted_at || choice.courses?.status === 'deleted')) throw new Error('申请包含已删除课程，请先联系学校处理')
  const billingMonths = Number(application.terms?.billing_months || SEMESTER_MONTHS)
  const monthlyAllowed = courseChoices.some((choice) => choice.courses && coursePricing(choice.courses, billingMonths).monthly != null) || (transportRequests?.[0] && transportPricing(transportRequests[0]).monthly != null)
  if (plan === 'monthly' && !monthlyAllowed) {
    throw new Error('这个申请不支持月付：课程未设置月费，也没有已批准的接送服务')
  }
  const items = courseChoices.flatMap((choice) => {
    const course = choice.courses || {}
    const rows = []
    const amount = courseTuitionCents(course, plan, billingMonths)
    if (amount) {
      const monthlyCourse = coursePricing(course, billingMonths).monthly != null
      rows.push({ description: `${course.title || 'Course'} ${plan === 'monthly' && monthlyCourse ? 'monthly tuition' : 'semester tuition'}`, amount_cents: amount })
    }
    if (plan === 'semester' && choice.include_book_fee && course.book_fee_cents) {
      rows.push({ description: `${course.title || 'Course'} book fee`, amount_cents: course.book_fee_cents })
    }
    return rows
  })
  if (plan === 'semester') {
    items.push({ description: 'Registration fee', amount_cents: REGISTRATION_FEE_CENTS })
  }

  const transportItem = transportInvoiceItem(transportRequests?.[0], plan)
  if (transportItem) items.push(transportItem)

  const totalCents = items.reduce((sum, item) => sum + item.amount_cents, 0)
  if (totalCents <= 0) throw new Error('无法创建账单：课程金额为空')

  if (existingInvoice) {
    if (!existingInvoice.invoice_items?.length) {
      await insertInvoiceItems(supabase, existingInvoice.id, items)
    }
    await updateApplicationStatus({ applicationId, status: 'payment_open' })
    return existingInvoice
  }

  const dueOn = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    .insert({
      parent_id: application.parent_id,
      student_id: application.student_id,
      application_id: application.id,
      term_id: application.term_id,
      invoice_category: 'course',
      item_key: `application:${application.id}:${plan}`,
      invoice_type: plan,
      period_key: periodKey,
      label: plan === 'monthly' ? 'Monthly invoice（课程 + 接送）' : 'Full semester invoice（课程 + 接送 + 一次性费用）',
      base_amount_cents: totalCents,
      total_cents: totalCents,
      status: 'unpaid',
      due_on: dueOn,
      payment_provider: 'quickpay',
      payment_opened_at: now
    })
    .select('id')
    .single()
  if (invoiceError) throw invoiceError

  await insertInvoiceItems(supabase, invoice.id, items)

  await updateApplicationStatus({ applicationId, status: 'payment_open' })
  return invoice
}

export async function confirmManualPaymentForApplication({ applicationId, invoiceId = '', provider = 'quickpay', amountCents = null, note = 'Admin manual confirmation', reference = '' }) {
  const supabase = await getSupabase()
  const now = new Date().toISOString()

  let invoiceQuery = supabase
    .from('invoices')
    .select('id, application_id, total_cents, paid_cents, status')
  invoiceQuery = invoiceId ? invoiceQuery.eq('id', invoiceId) : invoiceQuery.eq('application_id', applicationId)
  const { data: invoice, error: invoiceError } = await invoiceQuery.single()
  if (invoiceError) throw invoiceError
  if (invoice.status === 'paid') return invoice

  const amountDue = Math.max(0, (invoice.total_cents || 0) - (invoice.paid_cents || 0))
  if (amountDue <= 0) throw new Error('账单没有待确认金额')
  const paymentAmount = Math.min(Number(amountCents || amountDue), amountDue)
  if (paymentAmount <= 0) throw new Error('请输入有效收款金额')
  const nextPaidCents = Math.min((invoice.paid_cents || 0) + paymentAmount, invoice.total_cents || 0)
  const nextStatus = nextPaidCents >= (invoice.total_cents || 0) ? 'paid' : 'partial'

  const { error: paymentError } = await supabase.from('payments').insert({
    invoice_id: invoice.id,
    provider,
    amount_cents: paymentAmount,
    note,
    reference: reference || `manual-${invoice.id}-${Date.now()}`,
    received_at: now
  })
  if (paymentError) throw paymentError

  const { data: updatedInvoice, error: invoiceUpdateError } = await supabase
    .from('invoices')
    .update({
      paid_cents: nextPaidCents,
      status: nextStatus,
      updated_at: now
    })
    .eq('id', invoice.id)
    .select('id, application_id, total_cents, paid_cents, status')
    .single()
  if (invoiceUpdateError) throw invoiceUpdateError

  return updatedInvoice
}

export async function updateInvoiceAdminFields({ invoiceId, label, totalCents, dueOn, periodKey, invoiceType, status }) {
  const supabase = await getSupabase()
  const payload = {
    label,
    base_amount_cents: totalCents,
    total_cents: totalCents,
    due_on: dueOn || null,
    period_key: periodKey,
    invoice_type: invoiceType,
    status,
    updated_at: new Date().toISOString()
  }
  const { data, error } = await supabase
    .from('invoices')
    .update(payload)
    .eq('id', invoiceId)
    .select('id, label, total_cents, paid_cents, status, due_on, period_key, invoice_type')
    .single()
  if (error) throw error
  return data
}

export async function finalizeEnrollmentForApplication({ applicationId }) {
  const supabase = await getSupabase()

  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    .select('id, total_cents, paid_cents, status')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  if (invoiceError) throw invoiceError
  if (invoice.status !== 'paid' && (invoice.paid_cents || 0) < (invoice.total_cents || 0)) {
    throw new Error('Invoice 尚未付清，不能确认入班')
  }

  const { data: application, error: applicationError } = await supabase
    .from('applications')
    .select('id, student_id, term_id, application_course_choices(course_id, include_book_fee)')
    .eq('id', applicationId)
    .single()
  if (applicationError) throw applicationError

  const enrollmentRows = (application.application_course_choices || []).map((choice) => ({
    application_id: application.id,
    student_id: application.student_id,
    course_id: choice.course_id,
    term_id: application.term_id,
    include_book_fee: Boolean(choice.include_book_fee),
    status: 'active'
  }))
  if (enrollmentRows.length) {
    const { error: enrollmentError } = await supabase
      .from('enrollments')
      .upsert(enrollmentRows, { onConflict: 'student_id,course_id,term_id', ignoreDuplicates: true })
    if (enrollmentError) throw enrollmentError
  }

  await updateApplicationStatus({ applicationId, status: 'enrolled' })
  return { applicationId, invoiceId: invoice.id }
}

async function insertInvoiceItems(supabase, invoiceId, items) {
  const { error } = await supabase.from('invoice_items').insert(
    items.map((item) => ({
      invoice_id: invoiceId,
      description: item.description,
      amount_cents: item.amount_cents
    }))
  )
  if (error) throw error
}

function transportInvoiceItem(request, plan) {
  if (!request) return null
  const amount = transportCharge(request, plan)
  if (!amount) return null
  return {
    description: `${request.school_name || 'Transport'} ${plan === 'monthly' && transportPricing(request).monthly != null ? 'monthly transport' : 'semester transport'}`,
    amount_cents: Math.round(amount * 100)
  }
}

export async function getAuthState() {
  const supabase = await getSupabase()
  if (!supabase) return { user: null, session: null }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return { user: data.session?.user || null, session: data.session || null }
}

export async function ensureCurrentUserProfile(user) {
  const supabase = await getSupabase()
  if (!user) return null

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, role, full_name, email, phone, avatar_path, parent_profile_completed_at, emergency_contacts')
    .eq('id', user.id)
    .maybeSingle()
  if (error) throw error
  if (profile) {
    if (user.email_confirmed_at && user.email && profile.email !== user.email) {
      const { error: syncError } = await supabase.from('profiles').update({ email: user.email }).eq('id', user.id)
      if (syncError) throw syncError
      profile.email = user.email
    }
    return { ...profile, ...await getPortalAccess() }
  }

  await ensureParentProfile({
    user,
    fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent',
    phone: user.user_metadata?.phone || ''
  })

  return {
    id: user.id,
    role: 'parent',
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent',
    phone: user.user_metadata?.phone || '',
    ...await getPortalAccess()
  }
}

export async function getPortalAccess() {
  const supabase = await getSupabase()
  const { data, error } = await supabase.rpc('portal_access')
  if (error) throw new Error('暂时无法读取账号身份，请确认老师邀请的数据库更新已完成')
  return data
}

export async function signInParent(email, password) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  if (data.user) await ensureCurrentUserProfile(data.user)
  return data
}

export async function signUpParent({ email, password, fullName, phone }) {
  const values = parentProfileValues(fullName, phone)
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: values.fullName,
        phone: values.phone,
        role: 'parent'
      }
    }
  })
  if (error) throw error
  if (data.user && data.session) {
    await ensureParentProfile({ user: data.user, fullName, phone })
  }
  return data
}

export async function signInWithGoogle() {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin
    }
  })
  if (error) throw error
  return data
}

export async function sendPasswordReset(email) {
  const supabase = await getSupabase()
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl.replace(/\/$/, '')}/reset-password`
  })
  if (error) throw error
}

export async function updateCurrentUserPassword(password) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.updateUser({ password })
  if (error) throw error
  return data
}

export async function signOutParent() {
  const supabase = await getSupabase()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function ensureParentProfile({ user, fullName, phone }) {
  const supabase = await getSupabase()
  const fallbackName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent'
  const { data: existing, error: lookupError } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle()
  if (lookupError) throw lookupError
  // Contact edits made in My profile must survive later child/application saves.
  if (existing) return
  const payload = {
    full_name: fullName || fallbackName,
    email: user.email || '',
    phone: phone || user.user_metadata?.phone || ''
  }
  const { error } = await supabase.from('profiles').insert({ id: user.id, role: 'parent', ...payload })
  if (error) throw error
}

export async function parentAvatarUrl(path) {
  if (!path) return ''
  const supabase = await getSupabase()
  const { data, error } = await supabase.storage.from('parent-avatars').createSignedUrl(path, 3600)
  return error ? '' : data.signedUrl
}

export async function saveMyEmergencyContacts(contacts) {
  const values = validateEmergencyContacts(contacts)
  const { data,error } = await (await getSupabase()).rpc('save_my_emergency_contacts', {p_contacts:values})
  if (error) throw error
  return data
}

export async function saveMyParentProfile({ fullName, phone, avatar, removeAvatar = false }) {
  const values = parentProfileValues(fullName, phone)
  const supabase = await getSupabase()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) throw new Error('请先登录家长账号')
  const { data: current, error: currentError } = await supabase.from('profiles').select('avatar_path').eq('id', user.id).maybeSingle()
  if (currentError) throw currentError
  let uploadedPath = ''
  let nextPath = removeAvatar ? '' : null
  if (avatar) {
    uploadedPath = `${user.id}/${crypto.randomUUID()}.jpg`
    const { error } = await supabase.storage.from('parent-avatars').upload(uploadedPath, avatar, { contentType: 'image/jpeg', upsert: false })
    if (error) throw error
    nextPath = uploadedPath
  }
  const { data: profile, error } = await supabase.rpc('update_my_parent_profile', {
    p_full_name: values.fullName, p_phone: values.phone, p_avatar_path: nextPath
  })
  if (error) {
    if (uploadedPath) await supabase.storage.from('parent-avatars').remove([uploadedPath])
    throw error
  }
  if (current?.avatar_path && current.avatar_path !== profile.avatar_path) await supabase.storage.from('parent-avatars').remove([current.avatar_path])
  return { profile, avatarUrl: await parentAvatarUrl(profile.avatar_path) }
}

export async function submitParentApplication({ user, student, course, note, busService, includeBookFee }) {
  if (course.deletedAt || course.deleted_at || course.status === 'deleted') throw new Error('课程已删除，无法申请')
  const supabase = await getSupabase()
  await ensureParentProfile({ user, fullName: user.user_metadata?.full_name, phone: user.user_metadata?.phone })

  const { data: term, error: termError } = await supabase
    .from('terms')
    .select('id, name')
    .eq('status', 'active')
    .eq('application_open', true)
    .order('starts_on', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (termError) throw termError
  if (!term) throw new Error('No active term found. Run supabase/seed.sql in Supabase SQL Editor first.')
  if (course.termId && course.termId !== term.id) throw new Error('学期已切换，请刷新页面后重新选择课程')

  if (!student.id) throw new Error('请先添加孩子档案，再提交申请')
  const { data: allowed, error: accessError } = await supabase.rpc('can_edit_student', { p_student: student.id })
  if (accessError || !allowed) throw new Error('您没有管理此孩子的权限，请刷新后重试')
  const { data: existingStudent, error: existingStudentError } = await supabase.from('students').select('id,parent_id').eq('id', student.id).single()
  if (existingStudentError) throw existingStudentError
  const studentId = existingStudent.id

  const { data: existingApplication, error: existingApplicationError } = await supabase
    .from('applications')
    .select('id, status')
    .eq('student_id', studentId)
    .eq('term_id', term.id)
    .maybeSingle()
  if (existingApplicationError) throw existingApplicationError
  if (existingApplication && !['submitted', 'withdrawn'].includes(existingApplication.status)) {
    throw new Error('这个孩子本学期的申请已进入审核流程，请联系学校调整课程')
  }

  const courseTitle = course.title || course.id
  let application = existingApplication
  if (!application) {
    const { data: newApplication, error: applicationError } = await supabase
      .from('applications')
      .insert({
        parent_id: existingStudent.parent_id,
        student_id: studentId,
        term_id: term.id,
        requested_bus_service: Boolean(busService),
        parent_notes: [note, `Requested course: ${courseTitle}`].filter(Boolean).join('\n')
      })
      .select('id, status, created_at')
      .single()
    if (applicationError) throw applicationError
    application = newApplication
  } else if (application.status === 'withdrawn') {
    const { data: restoredApplication, error: restoreError } = await supabase
      .from('applications')
      .update({
        status: 'submitted',
        requested_bus_service: Boolean(busService),
        parent_notes: [note, `Requested course: ${courseTitle}`].filter(Boolean).join('\n'),
        updated_at: new Date().toISOString()
      })
      .eq('id', application.id)
      .select('id, status, created_at')
      .single()
    if (restoreError) throw restoreError
    application = restoredApplication
  }

  if (course.id && /^[0-9a-f-]{36}$/i.test(course.id)) {
    const { data: existingChoice, error: existingChoiceError } = await supabase
      .from('application_course_choices')
      .select('id')
      .eq('application_id', application.id)
      .eq('course_id', course.id)
      .maybeSingle()
    if (existingChoiceError) throw existingChoiceError
    if (!existingChoice) {
      const { error: choiceError } = await supabase.from('application_course_choices').insert({
        application_id: application.id,
        course_id: course.id,
        include_book_fee: Boolean(includeBookFee),
        priority: 1
      })
      if (choiceError) throw choiceError
    }
  }

  return { application, studentId, term }
}
