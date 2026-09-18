import { config, isProductionConnected } from './src/config.js'
import {
  ensureCurrentUserProfile,
  getAuthState,
  loadPortalData,
  saveCourse,
  saveTeacher,
  signInParent,
  signOutParent,
  signUpParent,
  confirmManualPaymentForApplication,
  openPaymentForApplication,
  saveTransportRequest,
  sendPortalMessage,
  submitParentApplication,
  updateTransportRequestStatus,
  updateApplicationStatus
} from './src/supabaseClient.js'

let courses = [
  { id: 'cn1', title: '马立平中文', en: 'Ma Liping Chinese', cat: '中文', teacher: '申老师', time: '3:45-4:45 PM', term: '2026 秋季 · 12周', price: 420, seats: 4, color: 'sun', icon: '文', desc: '识字、阅读、故事表达与文化活动。提交申请时再选择适合的课程级别。', bookFee: 80 },
  { id: 'math2', title: '新加坡数学', en: 'Singapore Math', cat: '数学', teacher: '杨老师', time: '4:45-5:45 PM', term: '2026 秋季 · 12周', price: 360, seats: 6, color: 'sage', icon: '∑', desc: '条形建模、逻辑推理与趣味数学挑战。提交申请时再选择适合的课程级别。', bookFee: 0 },
  { id: 'camp', title: '中秋(09/21/2026) Day Camp', en: 'Mid-Autumn Day Camp', cat: 'Camp', teacher: '肖老师', time: '4:45-5:45 PM', term: '单日活动', price: 120, seats: 9, color: 'moon', icon: '月', desc: '做月饼、创意手工、户外活动和桌游。', bookFee: 0 }
]

const roster = [
  ['Allison Wang', 'Grade 1', 'Ian / Shiqian', 'Cactus Ranch', '无'],
  ['Mia Chen', 'Grade 1', 'Sophia / David', 'Elsa England', '花生'],
  ['Leo Zhang', 'Kindergarten', 'Amy', 'Great Oaks', '无'],
  ['Emma Liu', 'Grade 1', 'Kevin / Lisa', 'Sommer', '乳糖']
]

const S = {
  role: 'parent',
  page: 'home',
  thread: 'cn1',
  termFilter: 'all',
  authMode: 'login',
  loading: isProductionConnected,
  user: null,
  uploads: [],
  teachers: [],
  terms: [],
  profiles: [],
  payments: [],
  enrollments: [],
  transportRequests: [],
  portalMessages: [],
  students: [
    { id: 'stu-allison', name: 'Allison Wang', grade: 'Grade 1', school: 'Cactus Ranch', birthdate: '2020-05-16' }
  ],
  applications: [
    {
      id: 'app-1001',
      parent: 'Ian / Shiqian',
      parentEmail: 'shenshiqian@outlook.com',
      studentId: 'stu-allison',
      student: 'Allison Wang',
      grade: 'Grade 1',
      courseIds: ['cn1', 'math2'],
      status: 'submitted',
      openDay: '未安排',
      notes: '中文基础不错，想试听数学。',
      paymentOpen: false,
      createdAt: 'Sep 13, 2026'
    },
    {
      id: 'app-1002',
      parent: 'Sophia Chen',
      parentEmail: 'sophia@example.com',
      studentId: 'stu-mia',
      student: 'Mia Chen',
      grade: 'Grade 1',
      courseIds: ['cn1'],
      status: 'open_day_attended',
      openDay: 'Sep 20 · 10:00 AM',
      notes: 'Open Day 已参加，阅读水平适合 G1。',
      paymentOpen: false,
      createdAt: 'Sep 10, 2026'
    },
    {
      id: 'app-1003',
      parent: 'Amy Zhang',
      parentEmail: 'amy@example.com',
      studentId: 'stu-leo',
      student: 'Leo Zhang',
      grade: 'Kindergarten',
      courseIds: ['after5'],
      status: 'payment_open',
      openDay: 'Sep 18 · 4:30 PM',
      notes: '已录取，等待付款。',
      paymentOpen: true,
      createdAt: 'Sep 9, 2026'
    }
  ],
  enrolled: ['after5'],
  invoices: [
    { id: 'INV-2026-2001', applicationId: 'app-1003', parent: 'Amy Zhang', student: 'Leo Zhang', item: '全周课后班 · 首月学费', method: 'QuickPay / Zelle', total: 780, paid: 0, status: 'unpaid', due: 'Sep 25, 2026' },
    { id: 'INV-2026-1042', applicationId: null, parent: 'Ian Wang', student: 'Allison Wang', item: '历史演示账单', method: 'QuickPay / Zelle', total: 420, paid: 420, status: 'paid', due: 'Sep 8, 2026' }
  ],
  messages: [
    ['cn1', '申老师', '今天 3:42 PM', '本周我们学习了“秋天”和“月亮”。请孩子们在家朗读课文第 3 页两遍。', 0],
    ['cn1', 'Ian', '今天 4:06 PM', '收到，谢谢申老师！Allison 很喜欢今天的故事。', 1],
    ['office', '招生办公室', '昨天 6:18 PM', '我们收到申请后会尽快处理。如需补充信息，学校会联系你。', 0]
  ]
}

const labels = { parent: '家长端', teacher: '老师端', admin: '管理员' }
const nav = {
  parent: [['home', '⌂', '首页'], ['courses', '册', '申请'], ['transport', '车', '接送'], ['messages', '◌', '消息'], ['billing', '＄', '账单']],
  teacher: [['teacher', '▦', '工作台'], ['roster', '人', '学生'], ['messages', '◌', '消息']],
  admin: [['admin', '▦', '总览'], ['applications', '审', '申请'], ['transport', '车', '接送'], ['courses', '册', '课程'], ['teachers', '师', '老师'], ['enrollments', '人', '报名'], ['billing', '＄', '财务'], ['backup', '⇩', '备份'], ['messages', '◌', '消息']]
}

const applicationLabels = {
  submitted: ['申请已提交', 'pending'],
  open_day_invited: ['已邀请 Open Day', 'pending'],
  open_day_attended: ['已参加 Open Day', 'paid'],
  no_show: ['未出席', 'pending'],
  accepted: ['已录取', 'paid'],
  waitlisted: ['候补', 'pending'],
  declined: ['暂不录取', 'pending'],
  payment_open: ['付款已开放', 'paid'],
  invoiced: ['账单已生成', 'pending'],
  paid: ['已付款', 'paid'],
  enrolled: ['报名完成', 'paid'],
  withdrawn: ['已撤回', 'pending']
}

const transportSchools = [
  ['Elsa England', '$360 Full Semester / $85 per Month · 4.5 Months'],
  ['Great Oak', '$360 Full Semester / $85 per Month · 4.5 Months'],
  ['Sommer', '$360 Full Semester / $85 per Month · 4.5 Months'],
  ['Brushy Creek', '$360 Full Semester / $85 per Month · 4.5 Months'],
  ['Challenger', '$550 Full Semester / $128 per Month · 4.5 Months'],
  ['Rutledge', '$550 Full Semester / $128 per Month · 4.5 Months'],
  ['Reagan', '$550 Full Semester / $128 per Month · 4.5 Months'],
  ['Cactus Ranch Elementary', '$470 Full Semester / $110 per Month · 4.5 Months'],
  ['Basis (Cedar Park Campus)', '$650 Full Semester / $150 per Month · 4.5 Months']
]

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => document.querySelectorAll(selector)
const usd = (amount) => '$' + amount.toFixed(2)
const root = $('#root')
const modeLabel = () => isProductionConnected ? 'Supabase connected' : 'Demo data'
const payLabel = () => config.paymentMode === 'stripe' ? 'Stripe Checkout' : config.paymentMode === 'zelle' ? 'QuickPay / Zelle manual confirmation' : 'Demo checkout'
const courseById = (id) => courses.find((course) => course.id === id)
const courseDisplayTitle = (course) => {
  if (!course) return ''
  if (course.cat === '中文') return '马立平中文'
  if (course.cat === '数学') return '新加坡数学'
  if (course.cat === 'Camp' && /中秋/i.test(course.title)) return '中秋(09/21/2026) Day Camp'
  return course.title
}
const courseDisplayTime = (course) => {
  if (!course) return ''
  if (course.cat === '中文') return '3:45-4:45 PM'
  if (['数学', '美术', '舞蹈', '阅读', '课后班', 'Camp'].includes(course.cat)) return '4:45-5:45 PM'
  return course.time || '时间待定'
}
const gradeLabels = ['PreK', 'Kindergarten', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5']
const normalizeGradeLabel = (grade) => ({
  'Pre-K': 'PreK',
  PreK: 'PreK',
  K: 'Kindergarten',
  Kindergarten: 'Kindergarten',
  Kindergarden: 'Kindergarten',
  '1st Grade': 'Grade 1',
  'First Grade': 'Grade 1',
  'Grade 1': 'Grade 1',
  '2nd Grade': 'Grade 2',
  'Second Grade': 'Grade 2',
  'Grade 2': 'Grade 2',
  '3rd Grade': 'Grade 3',
  '3nd Grade': 'Grade 3',
  'Third Grade': 'Grade 3',
  'Grade 3': 'Grade 3',
  '4th Grade': 'Grade 4',
  'Fourth Grade': 'Grade 4',
  'Grade 4': 'Grade 4',
  '5th Grade': 'Grade 5',
  'Fifth Grade': 'Grade 5',
  'Grade 5': 'Grade 5'
})[grade] || grade || ''
const applicationCourseLevel = (app) => normalizeGradeLabel(app.notes?.match(/课程级别[:：]\s*([^\n]+)/)?.[1]?.trim() || app.grade)
const appLabel = (status) => applicationLabels[status] || [status, 'pending']
const parentAppLabel = (status) => {
  if (['paid', 'enrolled'].includes(status)) return ['付款已完成', 'paid']
  if (['payment_open', 'invoiced'].includes(status)) return ['付款已开放', 'paid']
  return ['申请已提交', 'pending']
}
const adminAppLabel = (status) => {
  if (['submitted', 'open_day_invited', 'open_day_attended', 'no_show', 'waitlisted'].includes(status)) return ['submitted', 'pending']
  if (status === 'accepted') return ['accepted', 'paid']
  if (['payment_open', 'invoiced', 'paid'].includes(status)) return ['payment open', 'paid']
  if (status === 'enrolled') return ['enrolled', 'paid']
  return [status, 'pending']
}
const canParentPay = (app) => ['payment_open', 'invoiced'].includes(app.status)
const parentSchoolStatus = (app) => {
  return parentAppLabel(app.status)[0]
}
const parentApplicationNote = (app) => {
  if (['paid', 'enrolled'].includes(app.status)) return '付款已确认，报名已完成。'
  if (canParentPay(app)) return '付款已开放，请查看付款说明并完成付款。'
  return '申请已提交。学校会在有更新时通知你。'
}
const hasActiveCourseApplication = (studentId, courseId) => parentApplications().some((app) => app.studentId === studentId && app.courseIds.includes(courseId) && app.status !== 'declined')
const parentProgress = (app) => {
  const status = app?.status
  const step3 = ['payment_open', 'invoiced', 'paid', 'enrolled'].includes(status)
  const done3 = ['paid', 'enrolled'].includes(status)
  return [
    { label: '提交申请', state: status ? 'done' : 'current', note: status ? '已完成' : '待提交' },
    { label: '付款已开放', state: done3 ? 'done' : step3 ? 'current' : 'locked', note: step3 ? '已开放' : '等待通知' },
    { label: '付款已完成', state: done3 ? 'done' : 'locked', note: done3 ? '已完成' : '未完成' }
  ]
}
const activeParentEmail = () => S.user?.email || 'shenshiqian@outlook.com'
const activeParentName = () => S.user?.user_metadata?.full_name || S.user?.email?.split('@')[0] || 'Ian / Shiqian'
const initials = (text) => (text || 'GG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
const defaultPageForRole = (role) => role === 'admin' ? 'admin' : role === 'teacher' ? 'teacher' : 'home'
const currentTeacher = () => S.teachers.find((teacher) => teacher.profile_id === S.user?.id || teacher.email?.toLowerCase() === S.user?.email?.toLowerCase())
const teacherCourses = () => {
  const teacher = currentTeacher()
  return teacher ? courses.filter((course) => course.teacherId === teacher.id) : []
}
const teacherEnrollments = () => {
  const teacher = currentTeacher()
  return teacher ? S.enrollments.filter((enrollment) => enrollment.teacherId === teacher.id) : []
}
const termMatches = (item) => S.termFilter === 'all' || !item.termId || item.termId === S.termFilter
const filteredApplications = () => S.applications.filter(termMatches)
const termSelector = () => {
  if (S.role !== 'admin' || !S.terms.length) return ''
  const options = ['<option value="all">全部学期</option>'].concat(S.terms.map((term) => `<option value="${term.id}" ${S.termFilter === term.id ? 'selected' : ''}>${term.name || `${term.year} ${term.season}`}</option>`)).join('')
  return `<label class="field-label term-select">学期<select class="field-input" id="term-filter">${options}</select></label>`
}

function normalizeBirthdate(value) {
  if (!value) return ''
  const match = String(value).trim().match(/(\d{4})-(\d{2})-(\d{2})/)
  if (!match) throw new Error('生日格式不正确，请重新选择日期')

  const normalized = `${match[1]}-${match[2]}-${match[3]}`
  const date = new Date(`${normalized}T00:00:00Z`)
  const isValid =
    date.getUTCFullYear() === Number(match[1]) &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3])

  if (!isValid) throw new Error('生日日期不存在，请重新选择日期')
  return normalized
}

function safeBirthdate(value) {
  try {
    return normalizeBirthdate(value)
  } catch {
    return ''
  }
}

const brand = () => `<div class="brand"><img class="brand-logo" src="/glimmerlogo.png" alt="拾光中文学校 logo"><div><strong>拾光中文学校</strong><span>Glimmer Grove Academy</span></div></div>`
const head = (eyebrow, title, subtitle, action = '') => `<div class="page-header"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`
const stat = (icon, label, value, note, color) => `<div class="stat-card"><div class="stat-icon ${color}">${icon}</div><div><span>${label}</span><strong>${value}</strong><small>${note}</small></div></div>`

function shell() {
  if (S.loading) return loadingScreen()
  if (isProductionConnected && !S.user) return authScreen()

  return `<div class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-head">${brand()}</div>
      <div class="env-card"><span>${modeLabel()}</span><strong>${payLabel()}</strong></div>
      <nav>${nav[S.role].map((item) => `<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span>${item[0] === 'messages' ? '<i>2</i>' : ''}</button>`).join('')}</nav>
      <div class="sidebar-foot"><button data-toast="设置会在后续开放">⚙ 设置</button><button data-sign-out>↪ ${isProductionConnected ? '退出登录' : '退出演示'}</button></div>
    </aside>
    <main>
      <header class="topbar">
        <button class="icon-button menu-button" data-menu>☰</button>
        <div class="top-title"><span>${labels[S.role]}</span><small>2026 秋季学期 · ${modeLabel()}</small></div>
        <div class="top-actions">
          <button class="icon-button bell">♢<i></i></button><div class="avatar">${initials(activeParentName())}</div>
        </div>
      </header>
      <div class="page-wrap">${page()}</div>
    </main>
    <nav class="bottom-nav">${nav[S.role].map((item) => `<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span></button>`).join('')}</nav>
  </div>`
}

function loadingScreen() {
  return `<div class="auth-shell"><div class="auth-card"><div>${brand()}</div><h1>正在连接 Supabase...</h1><p>正在读取登录状态和申请数据。</p></div></div>`
}

function authScreen() {
  const isSignup = S.authMode === 'signup'
  return `<div class="auth-shell">
    <div class="auth-card">
      ${brand()}
      <span class="eyebrow">PARENT PORTAL</span>
      <h1>${isSignup ? '家长注册' : '家长登录'}</h1>
      <p>${isSignup ? '创建家长账号后即可提交孩子申请。' : '登录后可以查看申请和付款状态。'}</p>
      <form id="auth-form" class="auth-form">
        ${isSignup ? '<label>家长姓名<input id="auth-name" required placeholder="Parent full name"></label><label>电话<input id="auth-phone" placeholder="Phone"></label>' : ''}
        <label>Email<input id="auth-email" required type="email" autocomplete="email" placeholder="you@example.com"></label>
        <label>Password<input id="auth-password" required type="password" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="6" placeholder="至少 6 位"></label>
        <button class="button primary wide" type="submit">${isSignup ? '注册' : '登录'}</button>
      </form>
      <button class="text-button auth-toggle" data-auth-mode="${isSignup ? 'login' : 'signup'}">${isSignup ? '已有账号？去登录' : '还没有账号？创建家长账号'}</button>
      ${!isSignup ? '<a class="text-button auth-toggle" href="/forgot-password">忘记密码？</a>' : ''}
      <p class="tiny">如果 Supabase 开启了 email confirmation，注册后需要先点邮件里的确认链接再登录。</p>
    </div>
  </div>`
}

function page() {
  return ({
    home,
    courses: coursesPage,
    messages: messagesPage,
    gallery: galleryPage,
    billing: billingPage,
    teacher: teacherPage,
    teachers: teachersPage,
    roster: rosterPage,
    admin: adminPage,
    applications: applicationsPage,
    transport: transportPage,
    enrollments: enrollmentsPage,
    backup: backupPage
  }[S.page] || home)()
}

function parentApplications() {
  return S.applications.filter((app) => app.parentId === S.user?.id || app.parentEmail === activeParentEmail())
}

function mapRemoteCourse(course) {
  const term = course.terms ? `${course.terms.year} ${course.terms.season}` : '当前学期'
  const time = [course.weekday, course.starts_at?.slice(0, 5), course.ends_at?.slice(0, 5)].filter(Boolean).join(' ')
  return {
    id: course.id,
    termId: course.term_id,
    teacherId: course.teacher_id,
    title: course.title,
    en: course.category,
    cat: course.category,
    teacher: course.teacher_name || 'TBD',
    weekday: course.weekday || '',
    startsAt: course.starts_at?.slice(0, 5) || '',
    endsAt: course.ends_at?.slice(0, 5) || '',
    location: course.location || '',
    status: course.status || 'open',
    capacity: course.capacity || 12,
    time: time || '时间待定',
    term,
    price: (course.tuition_cents || 0) / 100,
    seats: Math.max(0, (course.capacity || 12) - 1),
    color: course.category === '数学' ? 'sage' : course.category === '美术' ? 'terracotta' : course.category === '舞蹈' ? 'moon' : course.category === '阅读' ? 'sage' : course.category === '课后班' ? 'terracotta' : course.category === 'Camp' ? 'moon' : 'sun',
    icon: course.category === '数学' ? '∑' : course.category === '美术' ? '艺' : course.category === '舞蹈' ? '舞' : course.category === '阅读' ? '读' : course.category === '课后班' ? '拾' : course.category === 'Camp' ? '月' : '文',
    desc: course.description || '课程介绍即将更新。',
    bookFee: (course.book_fee_cents || 0) / 100
  }
}

function mapRemoteApplication(app) {
  const choices = app.application_course_choices || []
  const student = app.students || {}
  const parent = app.parent || {}
  return {
    id: app.id,
    parent: parent.full_name || activeParentName(),
    parentId: app.parent_id,
    parentEmail: activeParentEmail(),
    studentId: app.student_id,
    termId: app.term_id,
    student: student.full_name || 'Student',
    grade: normalizeGradeLabel(student.grade),
    courseIds: choices.length ? choices.map((choice) => choice.course_id) : [],
    status: app.status,
    openDay: app.open_day_slot_id ? '已安排' : '未安排',
    notes: app.parent_notes || app.admin_notes || '申请已提交，等待学校安排 Open Day。',
    paymentOpen: ['payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status),
    createdAt: new Date(app.created_at || app.submitted_at).toLocaleDateString()
  }
}

function mapRemoteInvoice(invoice) {
  return {
    id: invoice.id,
    applicationId: invoice.application_id,
    parent: invoice.parent?.full_name || activeParentName(),
    student: invoice.students?.full_name || 'Student',
    item: invoice.label,
    items: (invoice.invoice_items || []).map((item) => ({
      description: item.description,
      amount: (item.amount_cents || 0) / 100
    })),
    method: invoice.payment_provider || payLabel(),
    total: (invoice.total_cents || 0) / 100,
    paid: (invoice.paid_cents || 0) / 100,
    status: invoice.status,
    due: invoice.due_on || ''
  }
}

function mapRemoteEnrollment(enrollment) {
  const student = enrollment.students || {}
  const course = enrollment.courses || {}
  return {
    id: enrollment.id,
    status: enrollment.status,
    student: student.full_name || 'Student',
    grade: normalizeGradeLabel(student.grade),
    school: student.elementary_school || '',
    allergies: student.allergies || '无',
    courseId: enrollment.course_id,
    termId: enrollment.term_id,
    courseTitle: course.title || '',
    teacherId: course.teacher_id || '',
    teacherName: course.teacher_name || '',
    courseTime: [course.weekday, course.starts_at?.slice(0, 5), course.ends_at?.slice(0, 5)].filter(Boolean).join(' ')
  }
}

function mapRemotePayment(payment) {
  return {
    id: payment.id,
    invoiceId: payment.invoice_id,
    applicationId: payment.invoices?.application_id || '',
    student: payment.invoices?.students?.full_name || '',
    provider: payment.provider,
    amount: (payment.amount_cents || 0) / 100,
    note: payment.note || '',
    reference: payment.reference || '',
    receivedAt: payment.received_at || ''
  }
}

function mapRemoteTransportRequest(request) {
  const student = request.students || {}
  const parent = request.parent || {}
  return {
    id: request.id,
    parentId: request.parent_id,
    parent: parent.full_name || activeParentName(),
    studentId: request.student_id,
    student: student.full_name || 'Student',
    schoolName: request.school_name || '',
    serviceType: request.service_type || '',
    scheduleNote: request.schedule_note || '',
    status: request.status || 'pending',
    adminNotes: request.admin_notes || '',
    createdAt: new Date(request.created_at).toLocaleDateString()
  }
}

function mapRemotePortalMessage(message) {
  const sender = message.sender || {}
  const parent = message.parent || {}
  return {
    id: message.id,
    parentId: message.parent_id,
    parent: parent.full_name || sender.full_name || 'Parent',
    senderId: message.sender_id,
    senderName: sender.full_name || 'Office',
    senderRole: message.sender_role,
    body: message.body,
    createdAt: message.created_at,
    timeLabel: new Date(message.created_at).toLocaleString()
  }
}

async function refreshRemoteData() {
  if (!isProductionConnected || !S.user) return
  const data = await loadPortalData()
  if (data.courses.length) courses = data.courses.map(mapRemoteCourse)
  S.teachers = data.teachers || []
  S.terms = data.terms || []
  S.profiles = data.profiles || []
  S.students = data.students.map((student) => ({
    id: student.id,
    name: student.full_name,
    grade: normalizeGradeLabel(student.grade),
    school: student.elementary_school,
    birthdate: safeBirthdate(student.birthdate)
  }))
  S.applications = data.applications.map(mapRemoteApplication)
  S.invoices = data.invoices.map(mapRemoteInvoice)
  S.payments = (data.payments || []).map(mapRemotePayment)
  S.enrollments = (data.enrollments || []).map(mapRemoteEnrollment)
  S.transportRequests = (data.transportRequests || []).map(mapRemoteTransportRequest)
  S.portalMessages = (data.portalMessages || []).map(mapRemotePortalMessage)
}

function home() {
  const apps = parentApplications()
  const active = apps[0]
  const [label, labelClass] = active ? parentAppLabel(active.status) : ['尚未申请', 'pending']
  return `${head('PARENT PORTAL', '申请与付款状态', '请先提交课程申请。学校确认后，会在这里开放付款入口。')}
    <section class="welcome-card">
      <div><span class="pill light">✦ 下午好，${activeParentName()}</span><h1>${label}</h1><p>${active ? `${active.student} · ${active.grade} · ${active.courseIds.map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('、')}` : '请选择课程并提交申请。'}</p><button class="button cream" data-page="courses">查看申请课程 ›</button></div>
      <div class="tree-art"><span>审</span><i></i><i></i><i></i></div>
    </section>
    <div class="stat-grid parent-stats">
      ${stat('审', '申请状态', label, active ? parentSchoolStatus(active) : '等待提交', labelClass === 'paid' ? 'green' : 'gold')}
      ${stat('讯', '学校通知', '请留意消息', '如需补充信息，学校会联系你', 'gold')}
      ${stat('$', '付款权限', active && canParentPay(active) ? '已开放' : '未开放', '确认后才显示付款', active && canParentPay(active) ? 'green' : 'rust')}
    </div>
    <section class="card table-card">
      <div class="section-title"><div><h2>我的申请</h2><p>付款信息只有在管理员开放后才可见</p></div><button class="text-button" data-page="courses">新增申请 ›</button></div>
      ${applicationCards(apps)}
    </section>
    <section class="two-col">
      <div class="card"><div class="section-title"><h2>申请流程</h2><span class="pill">Status</span></div>
        ${progressTimeline(parentProgress(active))}
      </div>
      <div class="card"><div class="section-title"><h2>最新通知</h2><span class="pill">2 条未读</span></div>
        <div class="notice"><div class="mini-avatar teacher">招</div><div><strong>招生办公室</strong><small>今天 3:42 PM</small><p>我们收到申请后会尽快处理。如需补充信息，学校会主动联系你。请先不要付款。</p></div></div>
        <button class="text-button" data-page="messages">打开消息中心 ›</button>
      </div>
    </section>`
}

function timeline(items) {
  return `<div class="application-flow">${items.map((item, index) => `<div><b>${index + 1}</b><span>${item}</span></div>`).join('')}</div>`
}

function statusCountTimeline(counts) {
  const items = [
    ['submitted', counts.submitted],
    ['accepted', counts.accepted],
    ['payment open', counts.paymentOpen],
    ['enrolled', counts.enrolled]
  ]
  return `<div class="application-flow">${items.map((item) => `<div><b>${item[1]}</b><span>${item[0]}</span></div>`).join('')}</div>`
}

function progressTimeline(items) {
  return `<div class="application-flow">${items.map((item, index) => `<div class="progress-step ${item.state}"><b>${item.state === 'done' ? '✓' : index + 1}</b><span>${item.label}<small>${item.note}</small></span></div>`).join('')}</div>`
}

function applicationCards(apps) {
  if (!apps.length) return '<p class="muted">暂无申请记录</p>'
  return `<div class="application-list">${apps.map((app) => {
    const [label, labelClass] = parentAppLabel(app.status)
    const invoice = S.invoices.find((item) => item.applicationId === app.id)
    return `<article class="application-card">
      <div class="item-top"><div><p class="item-title">${app.student}</p><p class="item-meta">${app.grade} · ${app.courseIds.map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('、')}</p></div><span class="status ${labelClass}">${label}</span></div>
      <p class="item-meta">学校状态：${parentSchoolStatus(app)}</p>
      <p class="item-meta">${parentApplicationNote(app)}</p>
      ${invoice && canParentPay(app) ? `<button class="button primary" data-pay="${invoice.id}">查看付款说明</button>` : '<p class="tiny">付款尚未开放。学校确认后会在这里显示 QuickPay/Zelle 或 Stripe 付款入口。</p>'}
    </article>`
  }).join('')}</div>`
}

function coursesPage() {
  const visibleCourses = courses.filter((course) => course.cat !== '课后班' && (S.role === 'admin' || course.status !== 'closed'))
  const filterNames = ['全部', '中文', '数学', '美术', '舞蹈', '阅读', 'Camp']
  return `${head('APPLICATION', S.role === 'admin' ? '课程管理' : '提交课程申请', S.role === 'admin' ? '管理员维护开放课程、容量、费用，并安排授课老师。' : '选择意向课程后提交申请；不会立即生成账单或付款链接。', S.role === 'admin' ? '<button class="button primary" data-course-new>＋ 新建课程</button>' : '')}
    ${termSelector()}
    ${S.role === 'admin' ? courseEnrollmentSummary(visibleCourses) : ''}
    <div class="toolbar"><div class="search">⌕ <input id="search" placeholder="搜索课程..."></div><div class="filters">${filterNames.map((name, index) => `<button data-filter="${name}" class="${index ? '' : 'active'}">${name}</button>`).join('')}</div></div>
    <div class="course-grid">${visibleCourses.map(courseCard).join('')}</div>`
}

function courseEnrollmentSummary(courseList) {
  const groups = new Map()
  courseList.forEach((course) => {
    if (['中文', '数学'].includes(course.cat)) {
      gradeLabels.forEach((grade) => groups.set(`${course.cat}:${grade}`, { subject: courseDisplayTitle(course), grade, course }))
    } else {
      groups.set(`${course.cat}:${course.id}`, { subject: courseDisplayTitle(course), grade: '-', course })
    }
  })
  const rows = [...groups.values()].map((group) => {
    const courseApps = filteredApplications().filter((app) => app.courseIds.includes(group.course.id) && (group.grade === '-' || applicationCourseLevel(app) === group.grade))
    const pending = courseApps.filter((app) => ['submitted', 'open_day_invited', 'open_day_attended', 'no_show', 'waitlisted'].includes(app.status)).length
    const accepted = courseApps.filter((app) => ['accepted', 'payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)).length
    const enrolled = S.enrollments.filter((enrollment) => enrollment.courseId === group.course.id && termMatches(enrollment) && (group.grade === '-' || normalizeGradeLabel(enrollment.grade) === group.grade)).length
    return [group.subject, group.grade, String(courseApps.length), String(pending), String(accepted), String(enrolled)]
  })
  return `<section class="card table-card"><div class="section-title"><div><h2>课程人数</h2><p>按科目和年级统计，每个孩子算一人。</p></div></div>${table(rows, ['科目', '年级', '总申请', '待处理', '通过', '正式报名'])}</section>`
}

function courseCard(course) {
  const open = course.status !== 'closed'
  return `<article class="course-card" data-cat="${course.cat}" data-key="${course.title} ${course.en}">
    <div class="course-cover ${course.color}"><span>${course.icon}</span><i>${course.cat}</i></div>
    <div class="course-body"><small>${course.en}</small><h2>${courseDisplayTitle(course)}</h2><p>${course.desc}</p>
      <ul><li>▣ ${courseDisplayTime(course)}</li><li>♙ ${course.teacher}</li></ul>
      <div class="course-footer"><div><strong>${usd(course.price)}</strong><small>${course.term}${course.bookFee ? ` · 书本费 ${usd(course.bookFee)}` : ''}</small></div>
        ${S.role === 'admin' ? `<div class="admin-actions"><span class="status ${open ? 'paid' : 'pending'}">${open ? 'open' : 'closed'}</span><button class="button secondary" data-course-toggle="${course.id}">${open ? '关闭报名' : '开放报名'}</button><button class="button secondary" data-course-edit="${course.id}">编辑课程</button></div>` : `<button class="button primary" data-apply="${course.id}">申请</button>`}
      </div>
      ${S.role === 'admin' ? `<div class="seats"><span style="width:${100 - course.seats * 7}%"></span><small>剩余 ${course.seats} 个名额</small></div>` : ''}
    </div>
  </article>`
}

function messagesPage() {
  if (isProductionConnected) return portalMessagesPage()
  const names = { cn1: '马立平中文', math2: '新加坡数学', office: '招生办公室' }
  const msgs = S.messages.filter((message) => message[0] === S.thread)
  return `${head('MESSAGES', '家校消息', '招生、课程和班级沟通集中在一个安全的地方')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3><button class="icon-button">＋</button></div>${[['office', '招生办公室', '管理员'], ['cn1', '马立平中文', '申老师'], ['math2', '新加坡数学', '杨老师']].map((thread) => `<button data-thread="${thread[0]}" class="${S.thread === thread[0] ? 'active' : ''}"><div class="mini-avatar">${thread[1][0]}</div><div><strong>${thread[1]}</strong><span>${thread[2]} · 点击查看消息</span></div></button>`).join('')}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${names[S.thread][0]}</div><div><strong>${names[S.thread]}</strong><span>${S.thread === 'office' ? '招生沟通' : '12 位家长 · 老师'}</span></div></div><div class="chat-body"><div class="date-chip">今天</div>${msgs.length ? msgs.map((m) => `<div class="message ${m[4] ? 'mine' : ''}"><small>${m[1]} · ${m[2]}</small><p>${m[3]}</p></div>`).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="输入消息..."><button class="send-button">➤</button></form></section>
    </div>`
}

function portalMessagesPage() {
  const parentIds = [...new Set(S.portalMessages.map((message) => message.parentId).filter(Boolean))]
  if (S.role === 'parent') {
    S.thread = S.user?.id || 'office'
  } else if (S.role === 'admin' && (!S.thread || S.thread === 'office' || !parentIds.includes(S.thread))) {
    S.thread = parentIds[0] || ''
  }
  const activeParentId = S.role === 'admin' ? S.thread : S.user?.id
  const msgs = S.portalMessages.filter((message) => message.parentId === activeParentId)
  const activeParentName = msgs[0]?.parent || '家长'
  const threads = S.role === 'admin'
    ? parentIds.map((parentId) => {
      const latest = [...S.portalMessages].reverse().find((message) => message.parentId === parentId)
      return [parentId, latest?.parent || '家长', latest?.body || '点击查看消息']
    })
    : [['office', '招生办公室', '招生沟通']]
  return `${head('MESSAGES', '家校消息', '家长和招生办公室的消息会保存到系统里。')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3></div>${threads.length ? threads.map((thread) => `<button data-thread="${thread[0]}" class="${(S.role === 'admin' ? S.thread === thread[0] : true) ? 'active' : ''}"><div class="mini-avatar">${initials(thread[1])}</div><div><strong>${thread[1]}</strong><span>${thread[2]}</span></div></button>`).join('') : '<p class="muted" style="padding:18px">暂无消息</p>'}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${S.role === 'admin' ? initials(activeParentName) : '招'}</div><div><strong>${S.role === 'admin' ? activeParentName : '招生办公室'}</strong><span>${S.role === 'admin' ? '家长对话' : '招生沟通'}</span></div></div><div class="chat-body"><div class="date-chip">消息记录</div>${msgs.length ? msgs.map((m) => `<div class="message ${m.senderId === S.user?.id ? 'mine' : ''}"><small>${m.senderName} · ${m.timeLabel}</small><p>${m.body}</p></div>`).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="${S.role === 'admin' && !activeParentId ? '暂无家长消息' : '输入消息...'}" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}><button class="send-button" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}>➤</button></form></section>
    </div>`
}

function galleryPage() {
  const stock = [['月饼制作', '#b77c52', '月'], ['中文故事时间', '#487565', '书'], ['秋日手工', '#c3935b', '秋'], ['户外探索', '#557c55', '行'], ['趣味数学', '#496b82', '数'], ['点心时间', '#a45d4c', '点']]
  return `${head('CLASS MOMENTS', S.role === 'teacher' ? '发布作业、照片和视频' : '班级作业与照片', S.role === 'teacher' ? '老师发布后，家长端只显示当前班级的最新内容。' : '只有本班已验证的家庭和老师可以查看。', S.role === 'teacher' ? '<label class="button primary" for="photos">▧ 上传课堂内容</label><input id="photos" hidden multiple accept="image/*" type="file">' : '')}
    <div class="privacy-banner"><b>✓</b><div><strong>隐私相册</strong><span>照片和作业文件应存放在 Supabase private bucket，通过短期 signed URL 访问。</span></div></div>
    <div class="gallery-grid">${S.uploads.map((file) => `<figure><img src="${file.url}" alt="${file.name}"><figcaption><strong>${file.name}</strong><span>刚刚上传 · 老师端</span></figcaption></figure>`).join('')}${stock.map((item, index) => `<figure><div class="photo-placeholder" style="background:${item[1]}"><span>${item[2]}</span><i>Glimmer Grove</i></div><figcaption><strong>${item[0]}</strong><span>9月 ${10 - index}日 · 申老师</span></figcaption></figure>`).join('')}</div>`
}

function table(rows, heads) {
  return `<div class="table-scroll"><table><thead><tr>${heads.map((head) => `<th>${head}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, index) => `<td>${index === 0 ? `<b>${cell}</b>` : cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}

function billingPage() {
  const admin = S.role === 'admin'
  const visibleInvoices = admin ? S.invoices : S.invoices.filter((invoice) => {
    if (!invoice.applicationId) return true
    const app = S.applications.find((item) => item.id === invoice.applicationId)
    return app && ['payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)
  })
  const rows = visibleInvoices.map((invoice) => [invoice.id, invoice.due, invoice.student, invoice.item, invoice.method, `<b>${usd(invoice.total)}</b>`, `<span class="status ${invoice.status === 'paid' ? 'paid' : 'pending'}">${invoice.status === 'paid' ? '已支付' : '待支付'}</span>`, `<button class="icon-button" data-invoice="${invoice.id}">▤</button>`])
  return `${head('BILLING', admin ? '财务与账单' : '账单与付款', admin ? 'Morning Star 风格账单模型：invoice、payment、reminder、import、deposit。' : '只有学校确认并开放付款后，账单和付款说明才会显示。')}
    ${admin ? `<div class="stat-grid">${stat('$', '本月已收', '$1,200', '2 笔付款', 'green')}${stat('◷', '待收款', '$780', '1 个家庭', 'gold')}${stat('▣', '付款方式', payLabel(), 'QuickPay/Zelle 或 Stripe', 'rust')}</div>` : paymentGateCard()}
    <section class="card table-card"><div class="section-title"><div><h2>${admin ? '最近交易' : 'Invoice 历史'}</h2><p>${visibleInvoices.length} 条可见账单</p></div><button class="button secondary" data-toast="CSV 导出会在管理后台启用">⇩ 导出</button></div>${table(rows, ['Invoice', '到期', '学生', '项目', '付款方式', '金额', '状态', ''])}</section>`
}

function paymentGateCard() {
  const openApp = parentApplications().find(canParentPay)
  if (!openApp) {
    return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT LOCKED</span><h2>付款尚未开放</h2><strong>$0.00</strong><p>学校确认并开放付款时，这里才会显示账单。</p></div><div class="card-visual"><span>LOCK</span><span>Review</span><b>Pending</b></div></div>`
  }
  const invoice = S.invoices.find((item) => item.applicationId === openApp.id)
  return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT OPEN</span><h2>${openApp.student} 的付款已开放</h2><strong>${usd(invoice?.total || 0)}</strong><p>${invoice?.item || '课程账单'} · ${payLabel()}</p><button class="button cream" data-pay="${invoice?.id}">查看付款说明</button></div><div class="card-visual"><span>PAY</span><span>${config.paymentMode === 'stripe' ? 'CARD' : 'QuickPay'}</span><b>${invoice?.id || 'Invoice'}</b></div></div>`
}

function teacherPage() {
  const teacher = currentTeacher()
  const ownCourses = teacherCourses()
  const ownEnrollments = teacherEnrollments()
  if (isProductionConnected && !teacher) {
    return `${head('TEACHER WORKSPACE', '老师工作台', '请联系管理员把你的登录邮箱添加到老师管理。')}
      <section class="card"><div class="section-title"><div><h2>未绑定老师资料</h2><p>当前登录邮箱：${S.user?.email || 'unknown'}</p></div></div><p class="tiny">管理员需要在“老师管理”里新增老师，并填写同一个 email，然后在课程管理中把课程分配给这位老师。</p></section>`
  }
  return `${head('TEACHER WORKSPACE', '老师工作台', `${teacher?.full_name || '老师'} 只能看到自己负责的课程和学生。`)}
    <div class="stat-grid">${stat('册', '我的课程', String(ownCourses.length || courses.slice(0, 2).length), '已分配课程', 'green')}${stat('人', '我的学生', String(ownEnrollments.length || roster.length), '正式报名名单', 'gold')}${stat('◌', '消息', '可用', '家校沟通', 'rust')}</div>
    <section class="two-col"><div class="card"><div class="section-title"><h2>我的课程</h2><span>日</span></div>${(ownCourses.length ? ownCourses : courses.slice(0, 2)).map(compactCourse).join('') || '<p class="muted">暂无分配课程</p>'}</div><div class="card quick-actions"><div class="section-title"><h2>快捷操作</h2></div><button data-page="roster"><b>人</b><strong>查看班级名单</strong><span>只显示我的课程学生</span></button><button data-page="messages"><b>◌</b><strong>打开消息</strong><span>查看家校沟通</span></button></div></section>`
}

function teachersPage() {
  const rows = S.teachers.map((teacher) => [
    teacher.full_name,
    teacher.email || '未填写',
    teacher.profile_id
      ? '<span class="status paid">已绑定账号</span>'
      : teacher.email ? '<span class="status pending">邮箱匹配模式</span>' : '<span class="status pending">未填写邮箱</span>',
    courses.filter((course) => course.teacherId === teacher.id).map(courseDisplayTitle).join('<br>') || '暂未安排',
    `<span class="status ${teacher.active ? 'paid' : 'pending'}">${teacher.active ? 'Active' : 'Inactive'}</span>`
  ])
  return `${head('TEACHERS', '老师管理', '创建老师资料，并在课程管理中把老师分配到课程。', '<button class="button primary" data-teacher-new>＋ 新增老师</button>')}
    <section class="card table-card"><div class="section-title"><div><h2>老师列表</h2><p>${S.teachers.length} 位老师 · 老师登录邮箱需与这里一致</p></div></div>${table(rows, ['老师', 'Email', '账号绑定', '负责课程', '状态'])}</section>`
}

function compactCourse(course) {
  return `<div class="compact-course"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>◷ ${courseDisplayTime(course)}</span><small>${course.teacher}</small></div><b>›</b></div>`
}

function rosterPage() {
  const teacher = currentTeacher()
  const rows = isProductionConnected && teacher
    ? teacherEnrollments().map((enrollment) => [enrollment.student, enrollment.grade, enrollment.courseTitle, enrollment.school, enrollment.allergies, `<span class="status paid">${enrollment.status}</span>`])
    : roster.map((row) => [row[0], row[1], 'Demo Course', row[3], row[4], '<span class="status paid">已签到</span>'])
  return `${head('CLASS ROSTER', '班级名单', '老师端只显示自己负责课程里的正式报名学生。')}<section class="card"><div class="section-title"><div><h2>学生名单</h2><p>${rows.length} 名学生</p></div><button class="button primary" data-toast="今日签到已保存">✓ 完成签到</button></div>${rows.length ? table(rows, ['学生', '年级', '课程', '学校', '过敏信息', '状态']) : '<p class="muted">暂无正式报名学生。管理员确认收款后会生成 roster。</p>'}</section>`
}

function adminPage() {
  const apps = filteredApplications()
  const activeApps = apps.filter((app) => !['withdrawn', 'declined'].includes(app.status))
  const submitted = activeApps.length
  const accepted = activeApps.filter((app) => ['accepted', 'payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)).length
  const paymentOpen = activeApps.filter((app) => ['payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)).length
  const enrolled = apps.filter((app) => app.status === 'enrolled').length
  return `${head('ADMIN DASHBOARD', '招生与运营总览', '处理申请、开放付款，并确认报名。', '<button class="button primary" data-page="applications">处理申请</button>')}
    ${termSelector()}
    <div class="stat-grid admin-stats">${stat('审', 'submitted', String(submitted), '总有效申请', 'gold')}${stat('✓', 'accepted', String(accepted), '已通过及之后', 'green')}${stat('$', 'payment open', String(paymentOpen), '付款开放及之后', 'rust')}${stat('人', 'enrolled', String(enrolled), '正式报名', 'blue')}</div>
    <section class="two-col"><div class="card enrollment-chart"><div class="section-title"><div><h2>申请状态</h2><p>当前招生漏斗</p></div><span class="pill">Status</span></div>${statusCountTimeline({ submitted, accepted, paymentOpen, enrolled })}</div><div class="card capacity"><div class="section-title"><h2>课程容量</h2><button class="text-button" data-page="courses">管理</button></div>${courses.filter((course) => course.cat !== '课后班').map((course) => `<div class="capacity-row"><div><strong>${courseDisplayTitle(course)}</strong><small>${12 - course.seats} / 12</small></div><div><span style="width:${(12 - course.seats) / 12 * 100}%"></span></div></div>`).join('')}</div></section>
    <section class="card table-card"><div class="section-title"><div><h2>最近申请</h2><p>submitted / accepted / payment open / enrolled</p></div><button class="text-button" data-page="applications">查看全部 ›</button></div>${applicationAdminTable()}</section>`
}

function applicationsPage() {
  return `${head('APPLICATIONS', '申请管理', '管理员在这里通过申请、撤回申请、开放付款，并确认报名。')}
    ${termSelector()}
    <section class="card table-card"><div class="section-title"><div><h2>申请队列</h2><p>${filteredApplications().length} 个家庭申请</p></div><button class="button secondary" data-toast="生产版会导出 CSV">⇩ 导出</button></div>${applicationAdminTable()}</section>`
}

function transportPage() {
  if (S.role === 'admin') return adminTransportPage()
  const requests = S.transportRequests.filter((request) => request.parentId === S.user?.id)
  const studentOptions = S.students.map((student) => `<option value="${student.id}">${student.name} · ${student.school || '学校待填'}</option>`).join('')
  const schoolOptions = transportSchools.map(([school]) => `<option value="${school}">${school}</option>`).join('')
  const firstPrice = transportSchools[0]?.[1] || ''
  const rows = requests.map((request) => {
    const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending'
    return [request.student, request.schoolName, request.serviceType, request.scheduleNote || '无', `<span class="status ${statusClass}">${transportStatusLabel(request.status)}</span>`]
  })
  return `${head('TRANSPORT', '接送服务申请', '接送服务单独申请，学校确认后会联系你。')}
    <section class="two-col">
      <form class="card auth-form" id="transport-form">
        <div class="section-title"><div><h2>提交接送申请</h2><p>请填写学校、服务类型和接送说明。</p></div></div>
        <label>孩子<select class="field-input" id="transport-student" required>${studentOptions || '<option value="">请先添加孩子</option>'}</select></label>
        <label>学校<select class="field-input" id="transport-school" required>${schoolOptions}</select></label>
        <div class="demo-payment"><b>$</b><div><strong>接送价格</strong><span id="transport-price">${firstPrice}</span></div></div>
        <label>接送说明<textarea class="demo-textarea" id="transport-note" placeholder="Dismissal 方式、老师姓名、日期、特殊注意事项..."></textarea></label>
        <button class="button primary wide" type="submit">提交申请</button>
      </form>
      <section class="card table-card"><div class="section-title"><div><h2>我的接送申请</h2><p>${requests.length} 条记录</p></div></div>${rows.length ? table(rows, ['孩子', '学校', '类型', '说明', '状态']) : '<p class="muted">暂无接送申请。</p>'}</section>
    </section>`
}

function adminTransportPage() {
  const sortedRequests = [...S.transportRequests].sort((a, b) => (a.schoolName || '').localeCompare(b.schoolName || '') || (a.student || '').localeCompare(b.student || ''))
  const rows = sortedRequests.map((request) => {
    const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending'
    const actions = request.status === 'pending'
      ? `<div class="admin-actions"><button class="button secondary compact-action" data-transport-action="${request.id}:approved">批准</button><button class="button secondary compact-action" data-transport-action="${request.id}:declined">拒绝</button></div>`
      : request.status === 'approved'
        ? `<div class="admin-actions"><button class="button primary compact-action" data-transport-action="${request.id}:active">标记进行中</button></div>`
        : ''
    return [request.parent, request.student, request.schoolName, request.serviceType, request.scheduleNote || '无', `<span class="status ${statusClass}">${transportStatusLabel(request.status)}</span>`, actions]
  })
  return `${head('TRANSPORT', '接送申请管理', '查看家长提交的接送服务申请，并由管理员审批。')}
    <section class="card table-card"><div class="section-title"><div><h2>接送申请</h2><p>${S.transportRequests.length} 条请求</p></div></div>${rows.length ? table(rows, ['家长', '孩子', '学校', '类型', '说明', '状态', '操作']) : '<p class="muted">暂无接送申请。</p>'}</section>`
}

function transportStatusLabel(status) {
  return ({ pending: '待审批', approved: '已批准', declined: '已拒绝', active: '进行中', completed: '已完成' })[status] || status
}

function applicationAdminTable() {
  const visibleApps = filteredApplications().filter((app) => !['withdrawn', 'declined'].includes(app.status))
  const rows = visibleApps.map((app) => {
    const [label, labelClass] = adminAppLabel(app.status)
    return [app.id, app.parent, app.student, app.courseIds.map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('<br>'), `<span class="status ${labelClass}">${label}</span>`, adminActions(app)]
  })
  return table(rows, ['申请', '家长', '学生', '课程', '状态', '操作'])
}

function adminActions(app) {
  const controls = []
  if (['submitted', 'open_day_invited', 'open_day_attended', 'no_show', 'waitlisted'].includes(app.status)) {
    controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:accept">通过</button><button class="button secondary compact-action" data-app-action="${app.id}:withdraw">撤回</button>`)
  }
  if (app.status === 'accepted') controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:openpay">开放付款</button>`)
  if (app.status === 'payment_open') controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:confirm">确认收款</button>`)
  return `<div class="admin-actions">${controls.join('')}</div>`
}

function enrollmentsPage() {
  const rows = S.enrollments.map((enrollment) => [
    enrollment.student,
    enrollment.grade,
    enrollment.courseTitle,
    enrollment.teacherName || 'TBD',
    enrollment.school,
    `<span class="status paid">${enrollment.status}</span>`
  ])
  return `${head('ENROLLMENTS', '正式报名', '付款确认后生成的真实 enrollment 名单。', '<button class="button secondary" data-backup-csv>⇩ 导出 CSV</button>')}<section class="card table-card"><div class="section-title"><div><h2>正式报名名单</h2><p>${rows.length} 条 enrollment</p></div></div>${rows.length ? table(rows, ['学生', '年级', '课程', '老师', '学校', '状态']) : '<p class="muted">暂无正式报名。Admin 确认收款后会自动生成。</p>'}</section>`
}

function backupPage() {
  const counts = [
    ['课程', courses.length],
    ['老师', S.teachers.length],
    ['学生', S.students.length],
    ['申请', S.applications.length],
    ['正式报名', S.enrollments.length],
    ['账单', S.invoices.length],
    ['付款', S.payments.length]
  ]
  return `${head('BACKUP', '数据备份', '导出当前系统核心数据，适合保存到本地或上传到 Google Drive。', '<div class="admin-actions"><button class="button primary" data-backup-json>⇩ 导出 JSON</button><button class="button secondary" data-backup-csv>⇩ 导出 CSV</button></div>')}
    <div class="stat-grid admin-stats">${counts.map(([label, value], index) => stat(index % 2 ? '▣' : '✓', label, String(value), '当前已加载记录', index % 3 === 0 ? 'green' : index % 3 === 1 ? 'gold' : 'blue')).join('')}</div>
    <section class="card table-card"><div class="section-title"><div><h2>备份内容</h2><p>这不是数据库恢复工具，但能保留每次误操作前后的完整业务快照。</p></div></div>
      ${table([
        ['courses', '课程、费用、容量、授课老师'],
        ['teachers', '老师资料和绑定邮箱'],
        ['terms', '学期设置'],
        ['students', '学生资料'],
        ['applications', '申请状态和 Open Day 信息'],
        ['enrollments', '正式报名名单'],
        ['invoices', '账单和付款状态'],
        ['payments', 'QuickPay/Zelle/Stripe 收款记录']
      ], ['数据集', '说明'])}
    </section>`
}

function applicationModal(course) {
  const selectedStudent = S.students.find((student) => !hasActiveCourseApplication(student.id, course.id)) || null
  const gradeOptions = gradeLabels
    .map((grade) => `<option value="${grade}" ${normalizeGradeLabel(selectedStudent?.grade) === grade ? 'selected' : ''}>${grade}</option>`)
    .join('')
  const levelOptions = gradeLabels
    .map((grade) => `<option value="${grade}">${grade}</option>`)
    .join('')
  const needsCourseLevel = ['中文', '数学'].includes(course.cat)
  const courseLevelField = needsCourseLevel
    ? `<label class="field-label">课程级别</label><select class="field-input" id="course-level" required><option value="">请选择课程级别</option>${levelOptions}</select>`
    : ''
  const studentPicker = S.students.length
    ? `<label class="field-label">选择孩子</label><div class="student-picker">${S.students.map((student) => {
      const alreadyApplied = hasActiveCourseApplication(student.id, course.id)
      return `<button class="student-option ${selectedStudent?.id === student.id ? 'selected' : ''}" data-student-pick="${student.id}" ${alreadyApplied ? 'disabled' : ''}><div class="mini-avatar">${initials(student.name)}</div><div><strong>${student.name}</strong><span>${alreadyApplied ? '已申请这门课' : `${student.grade || '年级待填'} · ${student.school || '学校待填'}`}</span></div></button>`
    }).join('')}<button class="add-child" data-student-new>＋ 添加另一个孩子</button></div>`
    : '<p class="tiny">请先填写孩子信息。以后同一个家长账号可以继续添加其他孩子。</p>'
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">APPLICATION</span><h2>提交申请</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="steps"><span class="active">1 学生</span><i></i><span>2 意向</span><i></i><span>3 提交</span></div>
    <div class="modal-content" id="flow"><div class="selected-program"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>${courseDisplayTime(course)}</span></div></div>
      ${studentPicker}
      <label class="field-label">学生姓名</label><input class="field-input" id="student-name" required placeholder="Student full name" value="${selectedStudent?.name || ''}">
      <label class="field-label">年级</label><select class="field-input" id="student-grade" required><option value="">请选择年级</option>${gradeOptions}</select>
      ${courseLevelField}
      <label class="field-label">生日</label><input class="field-input" id="student-birthdate" type="date" value="${selectedStudent?.birthdate || ''}">
      <label class="field-label">过敏 / 注意事项</label><input class="field-input" id="student-allergies" placeholder="None">
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button><button class="button primary wide" id="next">继续</button></div></div></div>`
}

function courseModal(course = {}) {
  const teacherOptions = ['<option value="">TBD</option>'].concat(S.teachers.map((teacher) => `<option value="${teacher.id}" ${course.teacherId === teacher.id ? 'selected' : ''}>${teacher.full_name}</option>`)).join('')
  const termOptions = S.terms.map((term) => `<option value="${term.id}" ${course.termId === term.id ? 'selected' : ''}>${term.name || `${term.year} ${term.season}`}</option>`).join('')
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">COURSE</span><h2>${course.id ? '编辑课程' : '新建课程'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="course-form">
      <input type="hidden" id="course-id" value="${course.id || ''}">
      <label>课程名称<input class="field-input" id="course-title" required value="${courseDisplayTitle(course) || ''}" placeholder="马立平中文"></label>
      <label>类别<select class="field-input" id="course-category"><option ${course.cat === '中文' ? 'selected' : ''}>中文</option><option ${course.cat === '数学' ? 'selected' : ''}>数学</option><option ${course.cat === '美术' ? 'selected' : ''}>美术</option><option ${course.cat === '舞蹈' ? 'selected' : ''}>舞蹈</option><option ${course.cat === '阅读' ? 'selected' : ''}>阅读</option><option ${course.cat === 'Camp' ? 'selected' : ''}>Camp</option></select></label>
      <label>授课老师<select class="field-input" id="course-teacher">${teacherOptions}</select></label>
      <label>学期<select class="field-input" id="course-term">${termOptions}</select></label>
      <label>星期<input class="field-input" id="course-weekday" value="${course.weekday || ''}" placeholder="周六"></label>
      <div class="form-grid"><label>开始时间<input class="field-input" id="course-starts" type="time" value="${course.startsAt || ''}"></label><label>结束时间<input class="field-input" id="course-ends" type="time" value="${course.endsAt || ''}"></label></div>
      <div class="form-grid"><label>容量<input class="field-input" id="course-capacity" type="number" min="1" value="${course.capacity || 12}"></label><label>状态<select class="field-input" id="course-status"><option value="open" ${course.status !== 'closed' ? 'selected' : ''}>open</option><option value="closed" ${course.status === 'closed' ? 'selected' : ''}>closed</option></select></label></div>
      <div class="form-grid"><label>学费<input class="field-input" id="course-tuition" type="number" min="0" step="1" value="${course.price || 0}"></label><label>书本费<input class="field-input" id="course-book-fee" type="number" min="0" step="1" value="${course.bookFee || 0}"></label></div>
      <label>地点<input class="field-input" id="course-location" value="${course.location || ''}" placeholder="教室 / 校区"></label>
      <label>课程介绍<textarea id="course-description" class="demo-textarea" placeholder="课程简介...">${course.desc || ''}</textarea></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存课程</button></div>
    </form></div></div>`
}

function teacherModal() {
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">TEACHER</span><h2>新增老师</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="teacher-form">
      <label>老师姓名<input class="field-input" id="teacher-name" required placeholder="Teacher full name"></label>
      <label>Email<input class="field-input" id="teacher-email" type="email" placeholder="teacher@example.com"></label>
      <label class="check-row"><input id="teacher-active" type="checkbox" checked><div><strong>Active</strong><span>启用后可安排到课程。</span></div></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存老师</button></div>
    </form></div></div>`
}

function paymentPlanModal(applicationId) {
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">PAYMENT</span><h2>开放付款</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="modal-content">
      <p class="muted">请选择这个家庭的付款方式。课程价格按学期价计算；按月付款时会按 4.5 个月拆分。</p>
      <div class="student-picker">
        <button class="student-option" data-payment-plan="${applicationId}:semester"><div class="mini-avatar">$</div><div><strong>Full Semester</strong><span>生成整学期账单，包含课程学期学费、接送学期费和一次性费用。</span></div></button>
        <button class="student-option" data-payment-plan="${applicationId}:monthly"><div class="mini-avatar">$</div><div><strong>Monthly</strong><span>生成本月账单，课程学费按学期价 / 4.5，接送按月费。</span></div></button>
      </div>
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button></div></div></div>`
}

function invoiceModal(invoice) {
  const app = invoice.applicationId ? S.applications.find((item) => item.id === invoice.applicationId) : null
  const locked = app && !canParentPay(app)
  const lineItems = invoice.items?.length ? invoice.items.map((item) => [item.description, '1', usd(item.amount)]) : [[invoice.item, '1', usd(invoice.total)]]
  return `<div class="modal-layer" id="modal"><div class="modal invoice-modal"><div class="modal-head no-print"><h2>Invoice</h2><button class="icon-button" data-close>×</button></div><div class="invoice-paper"><div class="invoice-brand">${brand()}<div><b>${invoice.id}</b><span>${invoice.status.toUpperCase()}</span></div></div><div class="invoice-meta"><div><small>BILL TO</small><strong>${invoice.parent}</strong><span>${invoice.student} · Family Account</span></div><div><small>DUE</small><strong>${invoice.due}</strong><span>${locked ? 'Payment locked' : 'Payment open'}</span></div></div>${table(lineItems, ['Description', 'Qty', 'Amount'])}<div class="invoice-total"><span>Total</span><b>${usd(invoice.total)}</b><span>Amount paid</span><b>${usd(invoice.paid)}</b><span>Amount due</span><b>${usd(Math.max(0, invoice.total - invoice.paid))}</b></div>${locked ? '<p class="tiny">付款尚未开放。请等待学校通知。</p>' : paymentPanel(invoice.total, invoice.id)}<footer><p>Thank you for learning and growing with us.</p><span>Glimmer Grove Academy · QuickPay/Zelle memo must include invoice id</span></footer></div><div class="modal-actions no-print"><button class="button secondary" data-close>关闭</button><button class="button primary" onclick="print()">打印 / 保存 PDF</button></div></div></div>`
}

function toast(text) {
  const element = document.createElement('div')
  element.className = 'toast'
  element.textContent = '✓ ' + text
  document.body.append(element)
  setTimeout(() => element.remove(), 2400)
}

function render() {
  root.innerHTML = shell()
  bind()
}

function bind() {
  $('[data-auth-mode]')?.addEventListener('click', (event) => {
    S.authMode = event.currentTarget.dataset.authMode
    render()
  })
  $('#auth-form')?.addEventListener('submit', handleAuthSubmit)
  $('[data-sign-out]')?.addEventListener('click', handleSignOut)
  $$('[data-page]').forEach((button) => button.onclick = () => { S.page = button.dataset.page; render() })
  $$('[data-toast]').forEach((button) => button.onclick = () => toast(button.dataset.toast))
  $('[data-menu]')?.addEventListener('click', () => $('.sidebar').classList.toggle('open'))
  $$('[data-thread]').forEach((button) => button.onclick = () => { S.thread = button.dataset.thread; render() })
  $('#term-filter')?.addEventListener('change', (event) => {
    S.termFilter = event.target.value
    render()
  })
  $('.composer')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const input = $('#msg')
    const body = input.value.trim()
    if (!body) return
    if (isProductionConnected) {
      try {
        await sendPortalMessage({ parentId: S.role === 'admin' ? S.thread : S.user?.id, body })
        await refreshRemoteData()
        render()
      } catch (error) {
        toast(error.message || '消息发送失败')
      }
    } else {
      S.messages.push([S.thread, S.role === 'teacher' ? '申老师' : S.role === 'admin' ? '学校管理员' : 'Ian', '刚刚', input.value, 1])
      render()
    }
  })
  $$('[data-filter]').forEach((button) => button.onclick = () => { $$('[data-filter]').forEach((item) => item.classList.remove('active')); button.classList.add('active'); filterCourses() })
  $('#search')?.addEventListener('input', filterCourses)
  $$('[data-apply]').forEach((button) => button.onclick = () => {
    const course = courseById(button.dataset.apply)
    document.body.insertAdjacentHTML('beforeend', applicationModal(course))
    modalBind(course)
  })
  $('[data-course-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', courseModal())
    modalBind()
  })
  $$('[data-course-edit]').forEach((button) => button.onclick = () => {
    const course = courseById(button.dataset.courseEdit)
    document.body.insertAdjacentHTML('beforeend', courseModal(course))
    modalBind()
  })
  $$('[data-course-toggle]').forEach((button) => button.onclick = () => toggleCourseRegistration(button.dataset.courseToggle))
  $('[data-teacher-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', teacherModal())
    modalBind()
  })
  $('#course-form')?.addEventListener('submit', handleCourseSubmit)
  $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit)
  $('#transport-form')?.addEventListener('submit', handleTransportSubmit)
  $('#transport-school')?.addEventListener('change', updateTransportPrice)
  updateTransportPrice()
  $$('[data-invoice]').forEach((button) => button.onclick = () => {
    const invoice = S.invoices.find((item) => item.id === button.dataset.invoice)
    document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice))
    modalBind()
  })
  $$('[data-pay]').forEach((button) => button.onclick = () => {
    const invoice = S.invoices.find((item) => item.id === button.dataset.pay)
    document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice))
    modalBind()
  })
  $$('[data-app-action]').forEach((button) => button.onclick = () => updateApplication(button.dataset.appAction))
  $$('[data-payment-plan]').forEach((button) => button.onclick = () => {
    $('#modal')?.remove()
    updateApplication(`openpay:${button.dataset.paymentPlan}`)
  })
  $$('[data-transport-action]').forEach((button) => button.onclick = () => updateTransportRequest(button.dataset.transportAction))
  $('[data-backup-json]')?.addEventListener('click', exportBackupJson)
  $('[data-backup-csv]')?.addEventListener('click', exportBackupCsv)
  $('#photos')?.addEventListener('change', (event) => {
    S.uploads.unshift(...[...event.target.files].slice(0, 6).map((file) => ({ name: file.name, url: URL.createObjectURL(file) })))
    render()
    toast('课堂内容已添加到演示相册')
  })
}

function backupDatasets() {
  return {
    courses: courses.map((course) => ({
      id: course.id,
      title: courseDisplayTitle(course),
      category: course.cat,
      teacher: course.teacher,
      term: course.term,
      time: courseDisplayTime(course),
      tuition: course.price,
      book_fee: course.bookFee,
      status: course.status || 'open'
    })),
    teachers: S.teachers.map((teacher) => ({
      id: teacher.id,
      full_name: teacher.full_name,
      email: teacher.email,
      active: teacher.active
    })),
    students: S.students.map((student) => ({
      id: student.id,
      name: student.name,
      grade: normalizeGradeLabel(student.grade),
      school: student.school,
      birthdate: student.birthdate
    })),
    applications: S.applications.map((app) => ({
      id: app.id,
      parent: app.parent,
      student: app.student,
      grade: normalizeGradeLabel(app.grade),
      courses: app.courseIds.map((id) => courseDisplayTitle(courseById(id)) || id).join('; '),
      status: app.status,
      notes: app.notes,
      created_at: app.createdAt
    })),
    enrollments: S.enrollments.map((enrollment) => ({
      id: enrollment.id,
      student: enrollment.student,
      grade: normalizeGradeLabel(enrollment.grade),
      course: enrollment.courseTitle,
      teacher: enrollment.teacherName,
      status: enrollment.status
    })),
    invoices: S.invoices.map((invoice) => ({
      id: invoice.id,
      parent: invoice.parent,
      student: invoice.student,
      item: invoice.item,
      method: invoice.method,
      total: invoice.total,
      paid: invoice.paid,
      status: invoice.status,
      due: invoice.due
    })),
    payments: S.payments.map((payment) => ({
      id: payment.id,
      invoice_id: payment.invoiceId,
      application_id: payment.applicationId,
      student: payment.student,
      provider: payment.provider,
      amount: payment.amount,
      reference: payment.reference,
      note: payment.note,
      received_at: payment.receivedAt
    })),
    transport_requests: S.transportRequests.map((request) => ({
      id: request.id,
      parent: request.parent,
      student: request.student,
      school_name: request.schoolName,
      service_type: request.serviceType,
      schedule_note: request.scheduleNote,
      status: request.status,
      admin_notes: request.adminNotes,
      created_at: request.createdAt
    }))
  }
}

function toCsv(rows) {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  return [headers.map(escape).join(','), ...rows.map((row) => headers.map((header) => escape(row[header])).join(','))].join('\n')
}

function downloadTextFile(filename, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function exportBackupJson() {
  const exportedAt = new Date().toISOString()
  const datasets = backupDatasets()
  const payload = {
    exportedAt,
    source: 'glimmer-grove-mvp',
    version: 1,
    counts: {
      courses: courses.length,
      teachers: S.teachers.length,
      terms: S.terms.length,
      students: S.students.length,
      applications: S.applications.length,
      enrollments: S.enrollments.length,
      invoices: S.invoices.length,
      payments: S.payments.length,
      transport_requests: S.transportRequests.length
    },
    data: {
      courses: datasets.courses,
      teachers: datasets.teachers,
      terms: S.terms,
      students: datasets.students,
      applications: datasets.applications,
      enrollments: datasets.enrollments,
      invoices: datasets.invoices,
      payments: datasets.payments,
      transport_requests: datasets.transport_requests
    }
  }
  downloadTextFile(`glimmer-grove-backup-${exportedAt.slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json')
  toast('备份文件已下载')
}

function exportBackupCsv() {
  const exportedAt = new Date().toISOString().slice(0, 10)
  const datasets = backupDatasets()
  Object.entries(datasets).forEach(([name, rows]) => {
    downloadTextFile(`glimmer-grove-${name}-${exportedAt}.csv`, toCsv(rows), 'text/csv;charset=utf-8')
  })
  toast('CSV 备份文件已下载')
}

async function handleCourseSubmit(event) {
  event.preventDefault()
  try {
    await saveCourse({
      id: $('#course-id')?.value || '',
      title: $('#course-title')?.value.trim(),
      category: $('#course-category')?.value,
      teacherId: $('#course-teacher')?.value || '',
      termId: $('#course-term')?.value || '',
      weekday: $('#course-weekday')?.value.trim(),
      startsAt: $('#course-starts')?.value || '',
      endsAt: $('#course-ends')?.value || '',
      capacity: $('#course-capacity')?.value,
      status: $('#course-status')?.value,
      tuition: $('#course-tuition')?.value,
      bookFee: $('#course-book-fee')?.value,
      location: $('#course-location')?.value.trim(),
      description: $('#course-description')?.value.trim()
    })
    $('#modal')?.remove()
    await refreshRemoteData()
    S.page = 'courses'
    render()
    toast('课程已保存')
  } catch (error) {
    toast(error.message || '课程保存失败')
  }
}

async function toggleCourseRegistration(courseId) {
  const course = courseById(courseId)
  if (!course) return
  const nextStatus = course.status === 'closed' ? 'open' : 'closed'
  try {
    if (isProductionConnected) {
      await saveCourse({ ...course, category: course.cat, tuition: course.price, status: nextStatus })
      await refreshRemoteData()
    } else {
      course.status = nextStatus
    }
    render()
    toast(nextStatus === 'open' ? '课程报名已开放' : '课程报名已关闭')
  } catch (error) {
    toast(error.message || '课程状态更新失败')
  }
}

async function handleTeacherSubmit(event) {
  event.preventDefault()
  try {
    await saveTeacher({
      fullName: $('#teacher-name')?.value.trim(),
      email: $('#teacher-email')?.value.trim(),
      active: $('#teacher-active')?.checked
    })
    $('#modal')?.remove()
    await refreshRemoteData()
    S.page = 'teachers'
    render()
    toast('老师已保存')
  } catch (error) {
    toast(error.message || '老师保存失败')
  }
}

async function handleTransportSubmit(event) {
  event.preventDefault()
  const studentId = $('#transport-student')?.value
  const student = S.students.find((item) => item.id === studentId)
  try {
    if (!student) throw new Error('请先选择孩子')
    const payload = {
      studentId,
      schoolName: $('#transport-school')?.value.trim(),
      serviceType: '放学接送',
      scheduleNote: $('#transport-note')?.value.trim()
    }
    if (!payload.schoolName) throw new Error('请填写学校')
    const price = transportPriceForSchool(payload.schoolName)
    payload.scheduleNote = [`价格：${price}`, payload.scheduleNote].filter(Boolean).join('\n')

    if (isProductionConnected) {
      await saveTransportRequest(payload)
      await refreshRemoteData()
    } else {
      S.transportRequests.unshift({
        id: `tr-${Math.floor(Math.random() * 9000 + 1000)}`,
        parentId: S.user?.id,
        parent: activeParentName(),
        studentId,
        student: student.name,
        schoolName: payload.schoolName,
        serviceType: payload.serviceType,
        scheduleNote: payload.scheduleNote,
        status: 'pending',
        adminNotes: '',
        createdAt: '刚刚'
      })
    }
    render()
    toast('接送申请已提交')
  } catch (error) {
    toast(error.message || '接送申请提交失败')
  }
}

function transportPriceForSchool(schoolName) {
  return transportSchools.find(([school]) => school === schoolName)?.[1] || '请联系学校确认价格'
}

function updateTransportPrice() {
  const priceBox = $('#transport-price')
  const school = $('#transport-school')?.value
  if (priceBox && school) priceBox.textContent = transportPriceForSchool(school)
}

async function handleAuthSubmit(event) {
  event.preventDefault()
  const email = $('#auth-email')?.value.trim()
  const password = $('#auth-password')?.value
  const fullName = $('#auth-name')?.value.trim()
  const phone = $('#auth-phone')?.value.trim()
  try {
    S.loading = true
    render()
    const result = S.authMode === 'signup'
      ? await signUpParent({ email, password, fullName, phone })
      : await signInParent(email, password)
    S.user = result.session?.user || (result.session ? result.user : null)
    if (!result.session) {
      S.loading = false
      S.authMode = 'login'
      render()
      toast('注册成功，请先检查邮箱完成确认后再登录')
      return
    }
    const profile = await ensureCurrentUserProfile(S.user)
    await refreshRemoteData()
    S.loading = false
    S.role = profile?.role || 'parent'
    S.page = defaultPageForRole(S.role)
    render()
    toast(S.authMode === 'signup' ? '家长账号已创建' : '登录成功')
  } catch (error) {
    S.loading = false
    render()
    toast(error.message || '登录失败')
  }
}

async function handleSignOut() {
  if (isProductionConnected) {
    await signOutParent()
    S.user = null
    S.page = 'home'
    render()
    toast('已退出登录')
    return
  }
  toast('演示账号已退出')
}

function filterCourses() {
  const cat = $('[data-filter].active')?.dataset.filter || '全部'
  const query = ($('#search')?.value || '').toLowerCase()
  $$('.course-card').forEach((card) => {
    card.style.display = (cat === '全部' || card.dataset.cat === cat) && card.dataset.key.toLowerCase().includes(query) ? '' : 'none'
  })
}

function paymentPanel(total, invoiceId) {
  if (config.paymentMode === 'stripe') {
    return `<div class="demo-payment"><b>↗</b><div><strong>Stripe Checkout</strong><span>生产环境会调用 /api/create-checkout-session。后端必须检查 application 状态是 payment_open。</span><button class="button secondary" data-toast="Stripe Checkout 会在连接真实 invoice 后启用">前往 Stripe</button></div></div>`
  }
  return `<div class="demo-payment"><b>ⓩ</b><div><strong>QuickPay / Zelle 手动付款</strong><span>收款人：${config.zelleRecipientName} · ${config.zelleRecipientEmail}。Memo 请写：${invoiceId} · ${usd(total)}。管理员确认到账后报名完成。</span></div></div>`
}

function modalBind(course) {
  const modal = $('#modal')
  $$('[data-close]').forEach((button) => button.onclick = () => modal.remove())
  $('#course-form')?.addEventListener('submit', handleCourseSubmit)
  $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit)
  if (!course) return

  let step = 1
  const initialStudent = S.students.find((student) => !hasActiveCourseApplication(student.id, course.id))
  const draft = { student: {}, selectedStudentId: initialStudent?.id || '', courseLevel: '', note: '', busService: false, includeBookFee: Boolean(course.bookFee) }
  $$('[data-student-pick]').forEach((button) => {
    button.onclick = () => {
      const student = S.students.find((item) => item.id === button.dataset.studentPick)
      if (!student) return
      draft.selectedStudentId = student.id
      $('#student-name').value = student.name || ''
      $('#student-grade').value = normalizeGradeLabel(student.grade)
      $('#student-birthdate').value = student.birthdate || ''
      if ($('#student-school')) $('#student-school').value = student.school || ''
      $$('[data-student-pick]').forEach((item) => item.classList.toggle('selected', item === button))
    }
  })
  $('[data-student-new]')?.addEventListener('click', () => {
    draft.selectedStudentId = ''
    $('#student-name').value = ''
    $('#student-grade').value = ''
    $('#student-birthdate').value = ''
    if ($('#student-school')) $('#student-school').value = ''
    $$('[data-student-pick]').forEach((item) => item.classList.remove('selected'))
  })
  $('#next').onclick = async () => {
    step += 1
    $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
    if (step === 2) {
      draft.student = {
        id: draft.selectedStudentId,
        fullName: $('#student-name')?.value.trim(),
        grade: normalizeGradeLabel($('#student-grade')?.value.trim()),
        birthdate: normalizeBirthdate($('#student-birthdate')?.value || ''),
        school: $('#student-school')?.value.trim(),
        allergies: $('#student-allergies')?.value.trim()
      }
      draft.courseLevel = $('#course-level')?.value.trim() || ''
      if (!draft.student.fullName || !draft.student.grade || (['中文', '数学'].includes(course.cat) && !draft.courseLevel)) {
        step = 1
        $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
        toast('请填写学生姓名、年级和课程级别')
        return
      }
      if (draft.student.id && hasActiveCourseApplication(draft.student.id, course.id)) {
        step = 1
        $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
        toast('这个孩子已经申请过这门课，请选择另一个孩子或添加新孩子')
        return
      }
      const bookChoice = course.bookFee
        ? `<label class="check-row"><input id="book" type="checkbox" checked><div><strong>需要教材</strong><span>${usd(course.bookFee)} · 确认后计入账单</span></div></label>`
        : ''
      $('#flow').innerHTML = `<h3>申请信息</h3>${draft.courseLevel ? `<div class="order-box"><div><span>课程级别</span><b>${draft.courseLevel}</b></div></div>` : ''}${bookChoice}<label class="field-label">家长备注</label><textarea id="parent-note" class="demo-textarea" placeholder="过敏、注意事项、学习背景或需要学校了解的信息...">${draft.student.allergies ? `过敏 / 注意事项：${draft.student.allergies}` : ''}</textarea>`
    } else if (step === 3) {
      draft.busService = false
      draft.includeBookFee = $('#book')?.checked || false
      draft.note = [`课程级别：${draft.courseLevel || 'N/A'}`, $('#parent-note')?.value.trim() || '家长已提交申请，等待学校确认。'].filter(Boolean).join('\n')
      $('#flow').innerHTML = `<div class="order-box"><h3>提交前确认</h3><div><span>${courseDisplayTitle(course)}</span><b>申请</b></div>${draft.courseLevel ? `<div><span>课程级别</span><b>${draft.courseLevel}</b></div>` : ''}<div><span>付款</span><b>暂不开放</b></div><hr><p class="tiny">提交后学校会处理申请。学校确认并开放付款后，系统才会显示 invoice 和 QuickPay/Zelle/Stripe 入口。</p></div>`
      $('#next').textContent = '提交申请'
    } else {
      try {
        $('#next').disabled = true
        $('#next').textContent = '提交中...'
        if (isProductionConnected && !S.user) {
          throw new Error('请先登录家长账号')
        }
        if (isProductionConnected) {
          await submitParentApplication({
            user: S.user,
            student: draft.student,
            course,
            note: draft.note,
            busService: draft.busService,
            includeBookFee: draft.includeBookFee
          })
          await refreshRemoteData()
        } else {
          S.applications.unshift({
            id: `app-${Math.floor(Math.random() * 9000 + 1000)}`,
            parent: activeParentName(),
            parentId: S.user?.id,
            parentEmail: activeParentEmail(),
            studentId: `stu-${Math.floor(Math.random() * 9000 + 1000)}`,
            termId: S.terms[0]?.id,
            student: draft.student.fullName,
            grade: draft.student.grade,
            courseIds: [course.id],
            status: 'submitted',
            openDay: '未安排',
            notes: draft.note,
            paymentOpen: false,
            createdAt: '刚刚'
          })
        }
        modal.remove()
        S.page = 'home'
        render()
        toast('申请已提交，未生成付款链接')
      } catch (error) {
        $('#next').disabled = false
        $('#next').textContent = '提交申请'
        toast(error.message || '申请提交失败')
      }
    }
  }
}

async function updateApplication(payload) {
  const parts = payload.split(':')
  let [id, action, paymentPlan] = parts
  if (parts[0] === 'openpay' && parts.length === 3) {
    action = 'openpay'
    id = parts[1]
    paymentPlan = parts[2]
  }
  const app = S.applications.find((item) => item.id === id)
  if (!app) return
  const statusByAction = {
    invite: 'open_day_invited',
    attend: 'open_day_attended',
    noshow: 'no_show',
    accept: 'accepted',
    waitlist: 'waitlisted',
    decline: 'declined',
    openpay: 'payment_open',
    confirm: 'enrolled',
    withdraw: 'withdrawn'
  }
  const nextStatus = statusByAction[action]
  if (!nextStatus) return

  if (action === 'openpay' && !paymentPlan) {
    document.body.insertAdjacentHTML('beforeend', paymentPlanModal(id))
    modalBind()
    return
  }

  if (isProductionConnected) {
    try {
      if (action === 'openpay') {
        await openPaymentForApplication({ applicationId: id, paymentPlan })
      } else if (action === 'confirm') {
        await confirmManualPaymentForApplication({ applicationId: id, provider: config.paymentMode === 'stripe' ? 'stripe' : 'quickpay' })
      } else {
        await updateApplicationStatus({ applicationId: id, status: nextStatus })
      }
      await refreshRemoteData()
      render()
      toast('申请状态已更新')
    } catch (error) {
      toast(error.message || '申请状态更新失败')
    }
    return
  }

  if (action === 'invite') {
    app.status = 'open_day_invited'
    app.openDay = 'Sep 20 · 10:00 AM'
    app.notes = '已发送 Open Day 邀请，等待家庭确认。'
  }
  if (action === 'attend') {
    app.status = 'open_day_attended'
    app.notes = '孩子已参加 Open Day，等待招生决定。'
  }
  if (action === 'noshow') {
    app.status = 'no_show'
    app.notes = '未出席 Open Day，需要跟进或重新安排。'
  }
  if (action === 'accept') {
    app.status = 'accepted'
    app.notes = '已录取。下一步由管理员开放付款。'
  }
  if (action === 'waitlist') {
    app.status = 'waitlisted'
    app.notes = '进入候补名单，暂不开放付款。'
  }
  if (action === 'decline') {
    app.status = 'declined'
    app.notes = '本期暂不匹配，未开放付款。'
  }
  if (action === 'withdraw') {
    app.status = 'withdrawn'
    app.paymentOpen = false
    app.notes = '管理员已撤回此申请。'
  }
  if (action === 'openpay') {
    app.status = 'payment_open'
    app.paymentOpen = true
    const plan = paymentPlan === 'monthly' ? 'monthly' : 'semester'
    const total = app.courseIds.reduce((sum, courseId) => {
      const course = courseById(courseId)
      const tuition = plan === 'monthly' ? (course?.price || 0) / 4.5 : (course?.price || 0)
      const bookFee = plan === 'semester' ? (course?.bookFee || 0) : 0
      return sum + tuition + bookFee
    }, plan === 'semester' ? 50 : 0)
    S.invoices.unshift({
      id: `INV-2026-${Math.floor(Math.random() * 9000 + 1000)}`,
      applicationId: app.id,
      parent: app.parent,
      student: app.student,
      item: plan === 'monthly' ? 'Monthly invoice（课程 + 接送）' : 'Full semester invoice（课程 + 接送 + 一次性费用）',
      method: payLabel(),
      total,
      paid: 0,
      status: 'unpaid',
      due: 'Sep 25, 2026'
    })
    app.notes = '付款已开放，家长端可见账单。'
  }
  if (action === 'confirm') {
    app.status = 'enrolled'
    const invoice = S.invoices.find((item) => item.applicationId === app.id)
    if (invoice) {
      invoice.paid = invoice.total
      invoice.status = 'paid'
    }
    app.courseIds.forEach((courseId) => {
      if (!S.enrolled.includes(courseId)) S.enrolled.push(courseId)
    })
    app.notes = '已确认收款，报名完成。'
  }

  render()
  toast('申请状态已更新')
}

async function updateTransportRequest(payload) {
  const [id, status] = payload.split(':')
  const request = S.transportRequests.find((item) => item.id === id)
  if (!request) return

  if (isProductionConnected) {
    try {
      await updateTransportRequestStatus({ requestId: id, status })
      await refreshRemoteData()
      render()
      toast('接送申请状态已更新')
    } catch (error) {
      toast(error.message || '接送申请更新失败')
    }
    return
  }

  request.status = status
  render()
  toast('接送申请状态已更新')
}

async function init() {
  if (!isProductionConnected) {
    S.loading = false
    render()
    return
  }

  try {
    const { user } = await getAuthState()
    S.user = user
    if (user) {
      const profile = await ensureCurrentUserProfile(user)
      S.role = profile?.role || 'parent'
      S.page = defaultPageForRole(S.role)
      await refreshRemoteData()
    }
  } catch (error) {
    toast(error.message || 'Supabase 连接失败')
  } finally {
    S.loading = false
    render()
  }
}

init()
