import { config, isProductionConnected } from './config.js'
import { createClient } from '@supabase/supabase-js'

let client

export async function getSupabase() {
  if (!isProductionConnected) return null
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey)
  }
  return client
}

export async function loadPortalData() {
  const supabase = await getSupabase()
  if (!supabase) return null

  const [{ data: courses }, { data: students }, { data: applications }, { data: invoices }] = await Promise.all([
    supabase.from('courses').select('*, terms(name, season, year)').eq('status', 'open').order('created_at'),
    supabase.from('students').select('*').order('created_at'),
    supabase
      .from('applications')
      .select('*, parent:profiles!applications_parent_id_fkey(id, full_name, phone), students(*), application_course_choices(course_id, include_book_fee, courses(*))')
      .order('created_at', { ascending: false }),
    supabase.from('invoices').select('*, invoice_items(*)').order('created_at', { ascending: false })
  ])

  return { courses: courses || [], students: students || [], applications: applications || [], invoices: invoices || [] }
}

export async function updateApplicationStatus({ applicationId, status }) {
  const supabase = await getSupabase()
  const now = new Date().toISOString()
  const timestampByStatus = {
    open_day_invited: { invited_at: now },
    open_day_attended: { attended_at: now },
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

export async function getAuthState() {
  const supabase = await getSupabase()
  if (!supabase) return { user: null, session: null }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return { user: data.session?.user || null, session: data.session || null }
}

export async function signInParent(email, password) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signUpParent({ email, password, fullName, phone }) {
  const supabase = await getSupabase()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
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

export async function signOutParent() {
  const supabase = await getSupabase()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function ensureParentProfile({ user, fullName, phone }) {
  const supabase = await getSupabase()
  const fallbackName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Parent'
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    role: 'parent',
    full_name: fullName || fallbackName,
    phone: phone || user.user_metadata?.phone || ''
  })
  if (error) throw error
}

export async function submitParentApplication({ user, student, course, note, busService, includeBookFee }) {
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

  const { data: existingStudent, error: existingStudentError } = await supabase
    .from('students')
    .select('id')
    .eq('parent_id', user.id)
    .eq('full_name', student.fullName)
    .maybeSingle()
  if (existingStudentError) throw existingStudentError

  let studentId = existingStudent?.id
  if (!studentId) {
    const { data: newStudent, error: studentError } = await supabase
      .from('students')
      .insert({
        parent_id: user.id,
        full_name: student.fullName,
        grade: student.grade,
        birthdate: student.birthdate || null,
        elementary_school: student.school || '',
        allergies: student.allergies || '',
        notes: student.notes || '',
        bus_service: Boolean(busService)
      })
      .select('id')
      .single()
    if (studentError) throw studentError
    studentId = newStudent.id
  }

  const courseTitle = course.title || course.id
  const { data: application, error: applicationError } = await supabase
    .from('applications')
    .insert({
      parent_id: user.id,
      student_id: studentId,
      term_id: term.id,
      requested_bus_service: Boolean(busService),
      parent_notes: [note, `Requested course: ${courseTitle}`].filter(Boolean).join('\n')
    })
    .select('id, status, created_at')
    .single()
  if (applicationError) throw applicationError

  if (course.id && /^[0-9a-f-]{36}$/i.test(course.id)) {
    const { error: choiceError } = await supabase.from('application_course_choices').insert({
      application_id: application.id,
      course_id: course.id,
      include_book_fee: Boolean(includeBookFee),
      priority: 1
    })
    if (choiceError) throw choiceError
  }

  return { application, studentId, term }
}
