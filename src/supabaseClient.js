import {parseCourseCapacity} from './courseCapacity.js'
import { config, isProductionConnected } from './config.js'
import { registrationClosedMessage,requireConfirmedEmail } from './registrationPolicy.js'
import {requestParentRegistration,registrationPasswordRequired} from './registrationCompletion.js'
import { createClient } from '@supabase/supabase-js'
import { parseTuition } from './coursePricing.js'
import { parentViewData } from './portalRoles.js'
import { parentProfileValues } from './parentProfile.js'
import { validateHomeworkFiles, validateHomeworkDetails } from './homework.js'
import { validateEmergencyContacts, studentEmergencyContacts } from './emergencyContacts.js'
import { mapInvoiceVersion,latestPublishedInvoices } from './invoiceVersions.js'

let client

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

  const [{ data: courses }, { data: teachers }, { data: terms }, { data: profiles }, { data: students }, { data: applications }, { data: invoices }, { data: payments }, { data: enrollments }, { data: transportRequests }, { data: portalMessages, error: portalMessageError }, { data: courseMessages, error: courseMessageError }] = await Promise.all([
    supabase.from('courses').select('*, terms(name, season, year, billing_months)').order('created_at'),
    supabase.from('teachers').select('*').order('full_name'),
    supabase.from('terms').select('*').order('starts_on', { ascending: false }),
    supabase.from('profiles').select('id, role, full_name, email, phone, avatar_path, parent_profile_completed_at, emergency_contacts, parent_profile_viewed_at'),
    supabase.from('students').select('*').order('created_at'),
    supabase
      .from('applications')
    .select('*, parent:profiles!applications_parent_id_fkey(id, full_name, email, phone), students(*), application_course_choices(course_id, include_book_fee, include_material_fee, include_clothing_fee, courses(*))')
      .order('created_at', { ascending: false }),
    supabase.from('invoices').select('*, invoice_items(*), parent:profiles!invoices_parent_id_fkey(full_name,email,phone), students(full_name,grade), applications(status)').order('created_at', { ascending: false }),
    supabase.from('payments').select('*, invoices(id, application_id, parent_id, students(full_name))').order('received_at', { ascending: false }),
    supabase.from('enrollments').select('*, students(*), courses(id, title, teacher_id, teacher_name, weekday, starts_at, ends_at)').order('created_at', { ascending: false }),
    supabase.from('transport_requests').select('*, parent:profiles!transport_requests_parent_id_fkey(id, full_name, phone), students(*)').is('superseded_at',null).order('created_at', { ascending: false }),
    supabase.from('portal_messages').select('*, parent:profiles!portal_messages_parent_id_fkey(id, full_name, email), sender:profiles!portal_messages_sender_id_fkey(id, full_name, email, role)').order('created_at'),
    supabase.from('course_messages').select('*, courses(id, title, category, teacher_id), sender:profiles!course_messages_sender_id_fkey(id, full_name, email, role)').order('created_at')
  ])

  const [creditResult, destinationResult, homeworkResult, applicantCounts] = await Promise.all([
    supabase.rpc('my_student_credit_ledger'),
    supabase.from('transport_destinations').select('*').order('school_name'),
    supabase.from('teacher_weekly_updates').select('id,course_id,teacher_id,title,due_on,homework,week_key,published_at,teacher_homework_files(id,file_name,mime_type,size_bytes,status)').eq('status','published').is('deleted_at',null).order('published_at',{ascending:false}),
    role==='parent' ? supabase.rpc('parent_course_application_counts') : Promise.resolve({data:[]})
  ])
  const data = { courses: courses || [], teachers: teachers || [], terms: terms || [], profiles: profiles || [], students: students || [], applications: applications || [], invoices: invoices || [], payments: payments || [], enrollments: enrollments || [], transportRequests: transportRequests || [], transportDestinations: destinationResult.data || [], destinationError: destinationResult.error?.message || '', portalMessages: portalMessages || [], courseMessages: courseMessages || [], credits: creditResult.data || [], creditError: creditResult.error?.message || '' }
  data.courseApplicationCounts=Object.fromEntries((applicantCounts.data || []).map(row=>[row.course_id,{registration:Number(row.registration_count),trial:Number(row.trial_count)}]))
  data.courseApplicationCountsError=applicantCounts.error ? '申请人数暂时无法读取' : ''
  if(role==='parent') {
    const {data:versions,error}=await supabase.rpc('my_invoice_versions')
    if(error) throw new Error('暂时无法读取已公开账单，请刷新重试')
    data.invoiceVersions=(versions || []).map(mapInvoiceVersion)
    data.invoices=latestPublishedInvoices(data.invoiceVersions).map(document=>({id:document.id,parent_id:document.parentId,student_id:document.studentId,version_document:document}))
  } else if(role==='admin') {
    const {data:versions,error}=await supabase.from('invoice_versions').select('id,invoice_id,version_number,is_published,published_at,created_at,total_cents,payment_status,billing_month,is_camp,first_published_at,deleted_at,documentRevision:document->>revision,isEin:document->snapshot->>show_ein').is('deleted_at',null).order('billing_month',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false})
    if(error) throw new Error('暂时无法读取账单版本，请刷新重试')
    data.invoiceVersions=(versions || []).map(mapInvoiceVersion)
  }
  data.messageError = portalMessageError || courseMessageError ? '通知暂时无法读取，请刷新重试。' : ''
  data.homework = homeworkResult.data || []
  data.homeworkError = homeworkResult.error ? '作业暂时无法读取，请刷新后重试' : ''
  const [waitlist,transportPayments] = await Promise.all([supabase.rpc('my_transport_waitlist_positions'),supabase.rpc('my_transport_payment_states')])
  data.transportRequests.forEach(request => {
    request.waitlist_position = waitlist.data?.[request.id] ?? null
    request.payment_state = transportPayments.data?.[request.id] ?? null
  })
  if (role === 'admin') {
    const privateNotes=await supabase.from('student_admin_notes').select('student_id,notes')
    if(privateNotes.error) throw new Error('管理员专用备注暂时无法读取，请刷新重试。')
    const notesByStudent=new Map((privateNotes.data || []).map(row=>[row.student_id,row.notes]))
    data.students.forEach(student=>{student.adminNotes=notesByStudent.get(student.id) || ''})
    const invitations=await supabase.rpc('admin_school_parent_invitations')
    data.schoolParentInvitations=invitations.data || []
    data.schoolParentInvitationError=invitations.error ? '注册邀请暂时无法读取，请刷新后重试。' : ''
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
  if(!destinationId || !Number.isInteger(semesterFeeCents) || semesterFeeCents<0) throw new Error('请重新选择当前学期的校车学校并确认价格')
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

export async function saveStudentAdminNotes(studentId,notes) {
  const {error}=await (await getSupabase()).from('student_admin_notes').upsert({student_id:studentId,notes,updated_at:new Date().toISOString()},{onConflict:'student_id'})
  if(error) throw error
}

export async function loadStudentProfileStamps(studentId,beforeId=null) {
  let query=(await getSupabase()).from('student_profile_stamps').select('id,student_id,term_id,event_type,actor_name,actor_email,occurred_at,changed_fields').eq('student_id',studentId).order('id',{ascending:false}).limit(6)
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

export async function saveStudentProfile({ student, sharedEmails = null, profileContacts = [], requestId = crypto.randomUUID() }) {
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

  const additions=validateEmergencyContacts(profileContacts,{allowEmpty:true})
  const { data, error } = await supabase.rpc('save_my_student_request', {p_request_id:requestId,p_student:payload,p_shared_emails:sharedEmails,p_profile_contacts:additions})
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

export async function cancelTransportSeat(requestId) {
  const { data, error } = await (await getSupabase()).rpc('cancel_transport_seat', { p_request_id: requestId })
  if(error) throw error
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
    allow_trial: course.allowTrial===true,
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
    ...Object.fromEntries(['book','material','clothing'].flatMap(key=>[[key+'_fee_cents',Math.round(Number(course[key+'Fee'] || 0)*100)],[key+'_fee_required',Number(course[key+'Fee'] || 0)>0 && course[key+'FeeRequired']===true]])),
    capacity: parseCourseCapacity(course.capacity),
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
  if(['accepted','waitlisted','declined'].includes(status)) {
    const {data,error}=await supabase.rpc('decide_course_application',{p_application_id:applicationId,p_status:status})
    if(error) throw error
    return data
  }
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

export async function confirmManualPaymentForApplication({ applicationId, invoiceId = '', provider = 'zelle', amountCents = null, note = '管理员手动确认收款', reference = '', requestId = crypto.randomUUID() }) {
  const supabase=await getSupabase()
  let targetId=invoiceId
  if(!targetId) {
    const {data,error}=await supabase.from('invoices').select('id').eq('application_id',applicationId).order('created_at',{ascending:false}).limit(1).single()
    if(error) throw error
    targetId=data.id
  }
  const {data,error}=await supabase.rpc('record_manual_invoice_payment',{
    p_invoice_id:targetId,p_amount_cents:amountCents,p_provider:provider==='stripe' ? 'manual' : provider,p_reference:reference,p_note:note,p_request_id:requestId
  })
  if(error) throw error
  return data
}
export async function reviseInvoice({invoiceId,revision,rows,label,dueOn,notes,showEin,requestId}) {
  const {data,error}=await (await getSupabase()).rpc('revise_school_invoice',{p_invoice_id:invoiceId,p_expected_revision:revision,p_rows:rows,p_label:label,p_due_on:dueOn || null,p_notes:notes,p_show_ein:showEin,p_request_id:requestId})
  if(error) throw error
  return data
}

export async function finalizeEnrollmentForApplication({ applicationId }) {
  const {data,error}=await (await getSupabase()).rpc('finalize_course_enrollment',{p_application_id:applicationId})
  if(error) throw error
  return data
}

export async function dropCourseApplication(applicationId) {
  const {data,error}=await (await getSupabase()).rpc('drop_course_application',{p_application_id:applicationId})
  if(error) throw error
  return data
}

export async function previewCombinedInvoice({studentId,termId,applicationIds,transportIds,plan='preferred',month=null}) {
  const {data,error}=await (await getSupabase()).rpc('preview_combined_invoice',{
    p_student_id:studentId,p_term_id:termId,p_application_ids:applicationIds,p_transport_ids:transportIds,p_plan:plan,p_month:month
  })
  if(error) throw error
  return data
}

export async function generateCombinedInvoice({studentId,termId,applicationIds,transportIds,plan,month,token,adjustments,dueOn,generationKey,notes='',showEin=false,excludedKeys=[],extraLines=[]}) {
  const {data,error}=await (await getSupabase()).rpc('create_itemized_invoice',{
    p_student_id:studentId,p_term_id:termId,p_application_ids:applicationIds,p_transport_ids:transportIds,p_plan:plan,p_month:month,
    p_expected_token:token,p_adjustments:adjustments,p_due_on:dueOn,p_generation_key:generationKey,p_notes:notes,p_show_ein:showEin,p_excluded_keys:excludedKeys,p_extra_lines:extraLines
  })
  if(error) throw error
  return data
}

export async function getAuthState() {
  const supabase = await getSupabase()
  if (!supabase) return { user: null, session: null }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  await requireConfirmedEmail(supabase.auth,{data:{...data,user:data.session?.user}})
  if(data.session && await registrationPasswordRequired(supabase)) {
    window.location.replace('/complete-registration')
    throw new Error('请先设置并确认登录密码，完成注册。')
  }
  return { user: data.session?.user || null, session: data.session || null }
}

async function invoiceEmailRequest(path='/api/invoice-email',payload) {
  const {session}=await getAuthState()
  if(!session?.access_token) throw new Error('请先登录管理员账号')
  const response=await fetch(path,{method:payload ? 'POST' : 'GET',headers:{Authorization:`Bearer ${session.access_token}`,...(payload ? {'Content-Type':'application/json'} : {})},...(payload ? {body:JSON.stringify(payload)} : {})})
  if(!response.ok) {
    const result=await response.json().catch(()=>({}))
    throw Object.assign(new Error(result.error || '账单邮件服务暂时不可用，请稍后重试'),{status:response.status})
  }
  return response
}
export const invoiceGmailStatus=async()=>(await invoiceEmailRequest()).json()
export const connectInvoiceGmail=async()=>(await invoiceEmailRequest('/api/invoice-email/gmail/start',{})).json()
export const createInvoiceEmailDraft=async(invoiceId,requestId,versionId=null)=>(await invoiceEmailRequest('/api/invoice-email',{action:'draft',invoiceId,requestId,versionId})).json()
export async function downloadInvoicePdf(invoiceId) {
  const response=await invoiceEmailRequest('/api/invoice-email',{action:'pdf',invoiceId})
  return response.blob()
}
export async function downloadInvoiceVersionPdf(versionId) {
  return (await invoiceEmailRequest('/api/invoice-versions',{versionId})).blob()
}
export async function readInvoiceVersion(versionId) {
  const {data,error}=await (await getSupabase()).from('invoice_versions').select('*').eq('id',versionId).single()
  if(error) throw new Error('此账单版本未公开，或你无权访问')
  return mapInvoiceVersion(data)
}
export async function setInvoiceVersionVisibility(versionId,visible,month=null) {
  const {data,error}=await (await getSupabase()).rpc('set_invoice_version_visibility',{p_version_id:versionId,p_visible:visible,p_month:month})
  if(error) throw error
  return data
}
export async function deleteInvalidInvoiceVersion(versionId) {
  const {error}=await (await getSupabase()).rpc('delete_invalid_invoice_version',{p_version_id:versionId})
  if(error) throw error
}

export async function ensureCurrentUserProfile(user) {
  const supabase = await getSupabase()
  if (!user) return null

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, role, full_name, email, phone, avatar_path, parent_profile_completed_at, emergency_contacts, parent_profile_viewed_at')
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
  await requireConfirmedEmail(supabase.auth,{data})
  if (data.user) await ensureCurrentUserProfile(data.user)
  return data
}

export async function signUpParent({ email, fullName, phone }) {
  if(!await registrationEmailReady())throw new Error('QA 注册验证邮件尚未配置，请联系管理员完成测试发信设置。')
  const supabase = await getSupabase()
  if(!await registrationIsOpen())throw new Error(registrationClosedMessage)
  return requestParentRegistration(supabase,{email,fullName,phone,siteUrl:window.location.origin})
}

export async function registrationIsOpen() {
  const {data,error}=await (await getSupabase()).rpc('registration_is_open')
  if(error)throw new Error('暂时无法读取注册状态，请刷新重试。')
  return data===true
}

export async function registrationEmailReady() {
  if(config.environment!=='qa')return true
  const {data,error}=await (await getSupabase()).rpc('qa_registration_email_ready')
  return !error && data===true
}

export async function setRegistrationOpen(open) {
  const {data,error}=await (await getSupabase()).rpc('set_registration_open',{p_open:open})
  if(error)throw error
  return data===true
}

export async function addSchoolParentInvitation(email) {
  const {data,error}=await (await getSupabase()).rpc('admin_add_school_parent_invitation',{p_email:email})
  if(error)throw error
  return data
}

export async function sendSchoolParentInvitation(invitationId) {
  const supabase=await getSupabase()
  const {data:{session}}=await supabase.auth.getSession()
  if(!session)throw new Error('请先登录管理员账号')
  const response=await fetch('/api/school-parent-invitations',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({invitationId})})
  const data=await response.json()
  if(!response.ok)throw new Error(data.error || '注册邀请发送失败')
  return data
}

export async function signInWithGoogle() {
  if(config.environment==='qa')throw new Error('QA 请使用现有测试账号的邮箱和密码登录')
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
  const values = validateEmergencyContacts(contacts,{allowEmpty:true})
  const { data,error } = await (await getSupabase()).rpc('save_my_emergency_contacts', {p_contacts:values})
  if (error) throw error
  return data
}

export async function markMyParentProfileViewed() {
  const {data,error}=await (await getSupabase()).rpc('mark_my_parent_profile_viewed')
  if(error)throw error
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

export async function loadParentRequestHistory(studentIds,beforeId=null) {
  if(!studentIds.length) return {records:[],hasMore:false}
  let query=(await getSupabase()).from('parent_request_events').select('id,request_kind,request_id,student_id,term_id,event_type,occurred_at,snapshot').in('student_id',studentIds).order('id',{ascending:false}).limit(51)
  if(beforeId!=null) query=query.lt('id',beforeId)
  const {data,error}=await query
  if(error) throw error
  return {records:(data || []).slice(0,50),hasMore:(data || []).length>50}
}

export async function submitParentApplication({ user, student, course, note, includeBookFee, includeMaterialFee, includeClothingFee, isTrial=false }) {
  if (course.deletedAt || course.deleted_at || course.status === 'deleted') throw new Error('课程已删除，无法申请')
  const supabase = await getSupabase()
  await ensureParentProfile({ user, fullName: user.user_metadata?.full_name, phone: user.user_metadata?.phone })
  const {data,error}=await supabase.rpc('submit_parent_course_application',{
    p_student_id:student.id,p_course_id:course.id,p_parent_note:note || '',p_include_book_fee:Boolean(includeBookFee),p_include_material_fee:Boolean(includeMaterialFee),p_include_clothing_fee:Boolean(includeClothingFee),p_is_trial:isTrial===true
  })
  if(error) throw error
  return data
}

export async function resolveParentTrialApplication(application,decision) {
  const {data,error}=await (await getSupabase()).rpc('resolve_parent_trial_application',{p_application_id:application.id,p_decision:decision,p_expected_updated_at:application.updatedAt || null})
  if(error)throw error
  return data
}

export async function changeStudentCourseAsAdmin({studentId,courseId,requestId,reason,replaceApplicationId,expectedUpdatedAt,allowGradeOverride,includeBookFee,includeMaterialFee,includeClothingFee}) {
  const {data,error}=await (await getSupabase()).rpc('admin_change_student_course',{
    p_student_id:studentId,p_course_id:courseId,p_request_id:requestId,p_reason:reason,
    p_replace_application_id:replaceApplicationId || null,p_expected_updated_at:expectedUpdatedAt || null,
    p_allow_grade_override:Boolean(allowGradeOverride),p_include_book_fee:Boolean(includeBookFee),p_include_material_fee:Boolean(includeMaterialFee),p_include_clothing_fee:Boolean(includeClothingFee)
  })
  if(error)throw error
  return data
}

export async function setInvoicePaymentVersion(versionId,enabled=true) {
 const {data,error}=await (await getSupabase()).rpc('set_invoice_payment_version',{p_version_id:versionId,p_enabled:enabled})
 if(error)throw error
 return data
}
