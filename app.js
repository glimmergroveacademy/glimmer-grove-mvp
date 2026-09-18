import { config, isProductionConnected } from './src/config.js'
import {
  ensureCurrentUserProfile,
  getAuthState,
  loadPortalData,
  sendPasswordReset,
  signInParent,
  signOutParent,
  signUpParent,
  updateCurrentUserPassword,
  confirmManualPaymentForApplication,
  openPaymentForApplication,
  submitParentApplication,
  updateApplicationStatus
} from './src/supabaseClient.js'

let courses = [
  { id: 'cn1', title: '马立平中文 · 一年级', en: 'Ma Liping Chinese · Grade 1', cat: '中文', teacher: '申老师', time: '周一、周三 4:00-5:00 PM', term: '2026 秋季 · 12周', price: 420, seats: 4, color: 'sun', icon: '文', desc: '识字、阅读、故事表达与文化活动。', bookFee: 80 },
  { id: 'math2', title: '新加坡数学 · 二年级', en: 'Singapore Math · Grade 2', cat: '数学', teacher: '杨老师', time: '周二 4:15-5:15 PM', term: '2026 秋季 · 12周', price: 360, seats: 6, color: 'sage', icon: '∑', desc: '条形建模、逻辑推理与趣味数学挑战。', bookFee: 60 },
  { id: 'after5', title: '全周课后班', en: '5-Day Afterschool Program', cat: '课后班', teacher: '拾光教师团队', time: '周一至周五 3:00-6:00 PM', term: '按月续费', price: 780, seats: 3, color: 'terracotta', icon: '拾', desc: '学校接送、点心、作业辅导和拓展活动。', bookFee: 0 },
  { id: 'camp', title: '中秋 Day Camp', en: 'Mid-Autumn Day Camp', cat: 'Camp', teacher: '肖老师', time: '9月21日 8:00 AM-5:00 PM', term: '单日活动', price: 120, seats: 9, color: 'moon', icon: '月', desc: '做月饼、创意手工、户外活动和桌游。', bookFee: 0 }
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
  authMode: 'login',
  loading: isProductionConnected,
  user: null,
  uploads: [],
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
    ['office', '招生办公室', '昨天 6:18 PM', 'Open Day 会包含 15 分钟课堂观察和 10 分钟家长沟通。', 0]
  ]
}

const labels = { parent: '家长端', teacher: '老师端', admin: '管理员' }
const nav = {
  parent: [['home', '⌂', '首页'], ['courses', '册', '申请'], ['messages', '◌', '消息'], ['gallery', '▧', '照片'], ['billing', '＄', '账单']],
  teacher: [['teacher', '▦', '工作台'], ['roster', '人', '学生'], ['messages', '◌', '消息'], ['gallery', '▧', '照片']],
  admin: [['admin', '▦', '总览'], ['applications', '审', '申请'], ['courses', '册', '课程'], ['enrollments', '人', '报名'], ['billing', '＄', '财务'], ['messages', '◌', '消息']]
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
  enrolled: ['报名完成', 'paid']
}

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => document.querySelectorAll(selector)
const usd = (amount) => '$' + amount.toFixed(2)
const root = $('#root')
const modeLabel = () => isProductionConnected ? 'Supabase connected' : 'Demo data'
const payLabel = () => config.paymentMode === 'stripe' ? 'Stripe Checkout' : config.paymentMode === 'zelle' ? 'QuickPay / Zelle manual confirmation' : 'Demo checkout'
const courseById = (id) => courses.find((course) => course.id === id)
const appLabel = (status) => applicationLabels[status] || [status, 'pending']
const canParentPay = (app) => ['payment_open', 'invoiced'].includes(app.status)
const activeParentEmail = () => S.user?.email || 'shenshiqian@outlook.com'
const activeParentName = () => S.user?.user_metadata?.full_name || S.user?.email?.split('@')[0] || 'Ian / Shiqian'
const initials = (text) => (text || 'GG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
const defaultPageForRole = (role) => role === 'admin' ? 'admin' : role === 'teacher' ? 'teacher' : 'home'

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
  if (S.authMode === 'update-password') return passwordUpdateScreen()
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
  const isForgot = S.authMode === 'forgot'
  return `<div class="auth-shell">
    <div class="auth-card">
      ${brand()}
      <span class="eyebrow">PARENT PORTAL</span>
      <h1>${isForgot ? '找回密码' : isSignup ? '家长注册' : '家长登录'}</h1>
      <p>${isForgot ? '输入账号邮箱，我们会发送重置密码邮件。' : isSignup ? '创建家长账号后即可提交孩子申请。' : '登录后可以查看申请、Open Day 和付款状态。'}</p>
      <form id="auth-form" class="auth-form">
        ${isSignup ? '<label>家长姓名<input id="auth-name" required placeholder="Parent full name"></label><label>电话<input id="auth-phone" placeholder="Phone"></label>' : ''}
        <label>Email<input id="auth-email" required type="email" autocomplete="email" placeholder="you@example.com"></label>
        ${isForgot ? '' : `<label>Password<input id="auth-password" required type="password" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="6" placeholder="至少 6 位"></label>`}
        <button class="button primary wide" type="submit">${isForgot ? '发送重置邮件' : isSignup ? '注册' : '登录'}</button>
      </form>
      <button class="text-button auth-toggle" data-auth-mode="${isSignup || isForgot ? 'login' : 'signup'}">${isSignup || isForgot ? '返回登录' : '还没有账号？创建家长账号'}</button>
      ${!isSignup && !isForgot ? '<button class="text-button auth-toggle" data-auth-mode="forgot">忘记密码？</button>' : ''}
      <p class="tiny">如果 Supabase 开启了 email confirmation，注册后需要先点邮件里的确认链接再登录。</p>
    </div>
  </div>`
}

function passwordUpdateScreen() {
  return `<div class="auth-shell">
    <div class="auth-card">
      ${brand()}
      <span class="eyebrow">PASSWORD RESET</span>
      <h1>设置新密码</h1>
      <p>请输入新密码。保存后可以用新密码重新登录。</p>
      <form id="password-update-form" class="auth-form">
        <label>新密码<input id="new-password" required type="password" autocomplete="new-password" minlength="6" placeholder="至少 6 位"></label>
        <label>确认新密码<input id="confirm-password" required type="password" autocomplete="new-password" minlength="6" placeholder="再次输入新密码"></label>
        <button class="button primary wide" type="submit">保存新密码</button>
      </form>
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
    roster: rosterPage,
    admin: adminPage,
    applications: applicationsPage,
    enrollments: enrollmentsPage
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
    title: course.title,
    en: course.category,
    cat: course.category,
    teacher: course.teacher_name || 'TBD',
    time: time || '时间待定',
    term,
    price: (course.tuition_cents || 0) / 100,
    seats: Math.max(0, (course.capacity || 12) - 1),
    color: course.category === '数学' ? 'sage' : course.category === '课后班' ? 'terracotta' : course.category === 'Camp' ? 'moon' : 'sun',
    icon: course.category === '数学' ? '∑' : course.category === '课后班' ? '拾' : course.category === 'Camp' ? '月' : '文',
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
    student: student.full_name || 'Student',
    grade: student.grade || '',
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

async function refreshRemoteData() {
  if (!isProductionConnected || !S.user) return
  const data = await loadPortalData()
  if (data.courses.length) courses = data.courses.map(mapRemoteCourse)
  S.students = data.students.map((student) => ({
    id: student.id,
    name: student.full_name,
    grade: student.grade,
    school: student.elementary_school,
    birthdate: safeBirthdate(student.birthdate)
  }))
  S.applications = data.applications.map(mapRemoteApplication)
  S.invoices = data.invoices.map(mapRemoteInvoice)
}

function home() {
  const apps = parentApplications()
  const active = apps[0]
  const [label, labelClass] = active ? appLabel(active.status) : ['尚未申请', 'pending']
  return `${head('PARENT PORTAL', '申请、Open Day 与付款状态', '家长可以先提交申请。学校 Open Day 评估并录取后，才会开放付款。')}
    <section class="welcome-card">
      <div><span class="pill light">✦ 下午好，${activeParentName()}</span><h1>${label}</h1><p>${active ? `${active.student} · ${active.grade} · ${active.courseIds.map((id) => courseById(id)?.title).filter(Boolean).join('、')}` : '请选择课程并提交申请。'}</p><button class="button cream" data-page="courses">查看申请课程 ›</button></div>
      <div class="tree-art"><span>审</span><i></i><i></i><i></i></div>
    </section>
    <div class="stat-grid parent-stats">
      ${stat('审', '申请状态', label, active ? active.openDay : '等待提交', labelClass === 'paid' ? 'green' : 'gold')}
      ${stat('日', 'Open Day', active?.openDay || '未安排', '学校邀请后显示时间', 'gold')}
      ${stat('$', '付款权限', active && canParentPay(active) ? '已开放' : '未开放', '录取后才显示付款', active && canParentPay(active) ? 'green' : 'rust')}
    </div>
    <section class="card table-card">
      <div class="section-title"><div><h2>我的申请</h2><p>付款信息只有在管理员开放后才可见</p></div><button class="text-button" data-page="courses">新增申请 ›</button></div>
      ${applicationCards(apps)}
    </section>
    <section class="two-col">
      <div class="card"><div class="section-title"><h2>Open Day 流程</h2><span class="pill">Screening</span></div>
        ${timeline(['提交申请', '学校邀请 Open Day', '孩子参加观察', '管理员录取 / 候补 / 拒绝', '录取后开放付款', '付款确认后正式报名'])}
      </div>
      <div class="card"><div class="section-title"><h2>最新通知</h2><span class="pill">2 条未读</span></div>
        <div class="notice"><div class="mini-avatar teacher">招</div><div><strong>招生办公室</strong><small>今天 3:42 PM</small><p>我们收到申请后会统一安排 Open Day。请先不要付款。</p></div></div>
        <button class="text-button" data-page="messages">打开消息中心 ›</button>
      </div>
    </section>`
}

function timeline(items) {
  return `<div class="application-flow">${items.map((item, index) => `<div><b>${index + 1}</b><span>${item}</span></div>`).join('')}</div>`
}

function applicationCards(apps) {
  if (!apps.length) return '<p class="muted">暂无申请记录</p>'
  return `<div class="application-list">${apps.map((app) => {
    const [label, labelClass] = appLabel(app.status)
    const invoice = S.invoices.find((item) => item.applicationId === app.id)
    return `<article class="application-card">
      <div class="item-top"><div><p class="item-title">${app.student}</p><p class="item-meta">${app.grade} · ${app.courseIds.map((id) => courseById(id)?.title).filter(Boolean).join('、')}</p></div><span class="status ${labelClass}">${label}</span></div>
      <p class="item-meta">Open Day：${app.openDay}</p>
      <p class="item-meta">${app.notes}</p>
      ${invoice && canParentPay(app) ? `<button class="button primary" data-pay="${invoice.id}">查看付款说明</button>` : '<p class="tiny">付款尚未开放。学校录取后会在这里显示 QuickPay/Zelle 或 Stripe 付款入口。</p>'}
    </article>`
  }).join('')}</div>`
}

function coursesPage() {
  return `${head('APPLICATION', S.role === 'admin' ? '课程管理' : '提交课程申请', S.role === 'admin' ? '管理员维护开放课程、容量和费用' : '选择意向课程后提交申请；不会立即生成账单或付款链接。', S.role === 'admin' ? '<button class="button primary" data-toast="课程创建表单将在生产后台启用">＋ 新建课程</button>' : '')}
    <div class="toolbar"><div class="search">⌕ <input id="search" placeholder="搜索课程..."></div><div class="filters">${['全部', '中文', '数学', '课后班', 'Camp'].map((name, index) => `<button data-filter="${name}" class="${index ? '' : 'active'}">${name}</button>`).join('')}</div></div>
    <div class="course-grid">${courses.map(courseCard).join('')}</div>`
}

function courseCard(course) {
  const alreadyRequested = parentApplications().some((app) => app.courseIds.includes(course.id) && !['declined', 'withdrawn'].includes(app.status))
  return `<article class="course-card" data-cat="${course.cat}" data-key="${course.title} ${course.en}">
    <div class="course-cover ${course.color}"><span>${course.icon}</span><i>${course.cat}</i></div>
    <div class="course-body"><small>${course.en}</small><h2>${course.title}</h2><p>${course.desc}</p>
      <ul><li>▣ ${course.time}</li><li>♙ ${course.teacher}</li></ul>
      <div class="course-footer"><div><strong>${usd(course.price)}</strong><small>${course.term}${course.bookFee ? ` · 书本费 ${usd(course.bookFee)}` : ''}</small></div>
        ${S.role === 'admin' ? `<button class="button secondary" data-toast="${course.title} 已进入编辑模式">编辑课程</button>` : alreadyRequested ? '<button class="button enrolled" disabled>已在申请中</button>' : `<button class="button primary" data-apply="${course.id}">申请试听</button>`}
      </div>
      <div class="seats"><span style="width:${100 - course.seats * 7}%"></span><small>仅剩 ${course.seats} 个名额</small></div>
    </div>
  </article>`
}

function messagesPage() {
  const names = { cn1: '马立平中文 · 一年级', math2: '新加坡数学 · 二年级', office: '招生办公室' }
  const msgs = S.messages.filter((message) => message[0] === S.thread)
  return `${head('MESSAGES', '家校消息', '招生、Open Day、课程和班级沟通集中在一个安全的地方')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3><button class="icon-button">＋</button></div>${[['office', '招生办公室', '管理员'], ['cn1', '马立平中文 · 一年级', '申老师'], ['math2', '新加坡数学 · 二年级', '杨老师']].map((thread) => `<button data-thread="${thread[0]}" class="${S.thread === thread[0] ? 'active' : ''}"><div class="mini-avatar">${thread[1][0]}</div><div><strong>${thread[1]}</strong><span>${thread[2]} · 点击查看消息</span></div></button>`).join('')}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${names[S.thread][0]}</div><div><strong>${names[S.thread]}</strong><span>${S.thread === 'office' ? '招生沟通' : '12 位家长 · 老师'}</span></div></div><div class="chat-body"><div class="date-chip">今天</div>${msgs.length ? msgs.map((m) => `<div class="message ${m[4] ? 'mine' : ''}"><small>${m[1]} · ${m[2]}</small><p>${m[3]}</p></div>`).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="输入消息..."><button class="send-button">➤</button></form></section>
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
  return `${head('BILLING', admin ? '财务与账单' : '账单与付款', admin ? 'Morning Star 风格账单模型：invoice、payment、reminder、import、deposit。' : '只有学校录取并开放付款后，账单和付款说明才会显示。')}
    ${admin ? `<div class="stat-grid">${stat('$', '本月已收', '$1,200', '2 笔付款', 'green')}${stat('◷', '待收款', '$780', '1 个家庭', 'gold')}${stat('▣', '付款方式', payLabel(), 'QuickPay/Zelle 或 Stripe', 'rust')}</div>` : paymentGateCard()}
    <section class="card table-card"><div class="section-title"><div><h2>${admin ? '最近交易' : 'Invoice 历史'}</h2><p>${visibleInvoices.length} 条可见账单</p></div><button class="button secondary" data-toast="CSV 导出会在管理后台启用">⇩ 导出</button></div>${table(rows, ['Invoice', '到期', '学生', '项目', '付款方式', '金额', '状态', ''])}</section>`
}

function paymentGateCard() {
  const openApp = parentApplications().find(canParentPay)
  if (!openApp) {
    return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT LOCKED</span><h2>付款尚未开放</h2><strong>$0.00</strong><p>Open Day 后，学校录取并开放付款时，这里才会显示账单。</p></div><div class="card-visual"><span>LOCK</span><span>Open Day</span><b>Pending</b></div></div>`
  }
  const invoice = S.invoices.find((item) => item.applicationId === openApp.id)
  return `<div class="payment-card card"><div><span class="eyebrow">PAYMENT OPEN</span><h2>${openApp.student} 的付款已开放</h2><strong>${usd(invoice?.total || 0)}</strong><p>${invoice?.item || '录取账单'} · ${payLabel()}</p><button class="button cream" data-pay="${invoice?.id}">查看付款说明</button></div><div class="card-visual"><span>PAY</span><span>${config.paymentMode === 'stripe' ? 'CARD' : 'QuickPay'}</span><b>${invoice?.id || 'Invoice'}</b></div></div>`
}

function teacherPage() {
  return `${head('TEACHER WORKSPACE', '老师工作台', '作业、课堂照片、班级学生和 Open Day 观察记录。')}
    <div class="stat-grid">${stat('人', '今日学生', '18 / 20', '2 人请假', 'green')}${stat('册', '待发布作业', '2 班级', '本周更新', 'gold')}${stat('审', 'Open Day 观察', '3 位学生', '等待备注', 'rust')}</div>
    <section class="two-col"><div class="card"><div class="section-title"><h2>今日课程</h2><span>日</span></div>${courses.slice(0, 2).map(compactCourse).join('')}</div><div class="card quick-actions"><div class="section-title"><h2>快捷操作</h2></div><button data-page="roster"><b>人</b><strong>查看班级名单</strong><span>签到与接送信息</span></button><button data-page="gallery"><b>▧</b><strong>上传作业/照片</strong><span>发布本周课堂内容</span></button><button data-page="applications"><b>审</b><strong>填写 Open Day 观察</strong><span>给招生决策参考</span></button></div></section>`
}

function compactCourse(course) {
  return `<div class="compact-course"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${course.title}</strong><span>◷ ${course.time}</span><small>${course.teacher}</small></div><b>›</b></div>`
}

function rosterPage() {
  const rows = roster.map((row) => [row[0], ...row.slice(1), '<span class="status paid">已签到</span>'])
  return `${head('CLASS ROSTER', '班级名单', '老师端可查看学生、家长、接送学校与过敏信息。')}<section class="card"><div class="section-title"><div><h2>学生名单</h2><p>4 名学生 · 今日全部到课</p></div><button class="button primary" data-toast="今日签到已保存">✓ 完成签到</button></div>${table(rows, ['学生', '年级', '家长', '学校', '过敏信息', '状态'])}</section>`
}

function adminPage() {
  const pending = S.applications.filter((app) => ['submitted', 'open_day_invited', 'open_day_attended'].includes(app.status)).length
  const paymentOpen = S.applications.filter((app) => app.status === 'payment_open').length
  return `${head('ADMIN DASHBOARD', '招生与运营总览', '围绕 Open Day 的申请审批、账单和付款确认。', '<button class="button primary" data-page="applications">处理申请</button>')}
    <div class="stat-grid admin-stats">${stat('审', '待处理申请', String(pending), 'Open Day / 决策', 'gold')}${stat('✓', '已开放付款', String(paymentOpen), '等待付款', 'green')}${stat('$', '待收款', '$780', 'QuickPay/Zelle', 'rust')}${stat('人', '正式报名', String(S.enrolled.length), '付款确认后生成', 'blue')}</div>
    <section class="two-col"><div class="card enrollment-chart"><div class="section-title"><div><h2>申请状态</h2><p>当前招生漏斗</p></div><span class="pill">Open Day</span></div>${timeline(['Submitted', 'Invited', 'Attended', 'Accepted', 'Payment open', 'Enrolled'])}</div><div class="card capacity"><div class="section-title"><h2>课程容量</h2><button class="text-button" data-page="courses">管理</button></div>${courses.map((course) => `<div class="capacity-row"><div><strong>${course.title}</strong><small>${12 - course.seats} / 12</small></div><div><span style="width:${(12 - course.seats) / 12 * 100}%"></span></div></div>`).join('')}</div></section>
    <section class="card table-card"><div class="section-title"><div><h2>最近申请</h2><p>点击进入申请管理完成 Open Day 决策</p></div><button class="text-button" data-page="applications">查看全部 ›</button></div>${applicationAdminTable()}</section>`
}

function applicationsPage() {
  return `${head('APPLICATIONS', 'Open Day 申请管理', '管理员在这里邀请 Open Day、标记出席、录取/候补/拒绝，并只给录取家庭开放付款。')}
    <section class="card table-card"><div class="section-title"><div><h2>申请队列</h2><p>${S.applications.length} 个家庭申请</p></div><button class="button secondary" data-toast="生产版会导出 CSV">⇩ 导出</button></div>${applicationAdminTable()}</section>`
}

function applicationAdminTable() {
  const rows = S.applications.map((app) => {
    const [label, labelClass] = appLabel(app.status)
    return [app.id, app.parent, app.student, app.courseIds.map((id) => courseById(id)?.title).filter(Boolean).join('<br>'), app.openDay, `<span class="status ${labelClass}">${label}</span>`, adminActions(app)]
  })
  return table(rows, ['申请', '家长', '学生', '课程', 'Open Day', '状态', '操作'])
}

function adminActions(app) {
  const controls = []
  if (app.status === 'submitted') controls.push(`<button class="button secondary compact-action" data-app-action="${app.id}:invite">邀请</button>`)
  if (app.status === 'open_day_invited') controls.push(`<button class="button secondary compact-action" data-app-action="${app.id}:attend">出席</button><button class="button secondary compact-action" data-app-action="${app.id}:noshow">No-show</button>`)
  if (['open_day_attended', 'no_show'].includes(app.status)) controls.push(`<button class="button secondary compact-action" data-app-action="${app.id}:accept">录取</button><button class="button secondary compact-action" data-app-action="${app.id}:waitlist">候补</button><button class="button secondary compact-action" data-app-action="${app.id}:decline">拒绝</button>`)
  if (app.status === 'accepted') controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:openpay">开放付款</button>`)
  if (app.status === 'payment_open') controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:confirm">确认收款</button>`)
  return `<div class="admin-actions">${controls.join('')}</div>`
}

function enrollmentsPage() {
  const rows = S.enrolled.map((courseId) => {
    const course = courseById(courseId)
    return ['Allison / Leo', course?.title || courseId, '2026 秋季', usd(course?.price || 0), '<span class="status paid">已确认</span>']
  })
  return `${head('ENROLLMENTS', '正式报名', '只有付款确认后，才从 application 转为 enrollment。', '<button class="button secondary">⇩ 导出 CSV</button>')}<section class="card">${table(rows, ['学生', '课程', '学期', '金额', '状态'])}</section>`
}

function applicationModal(course) {
  const selectedStudent = S.students[0]
  const studentPicker = S.students.length
    ? `<label class="field-label">选择孩子</label><div class="student-picker">${S.students.map((student, index) => `<button class="student-option ${index === 0 ? 'selected' : ''}" data-student-pick="${student.id}"><div class="mini-avatar">${initials(student.name)}</div><div><strong>${student.name}</strong><span>${student.grade || '年级待填'} · ${student.school || '学校待填'}</span></div></button>`).join('')}<button class="add-child" data-student-new>＋ 添加另一个孩子</button></div>`
    : '<p class="tiny">请先填写孩子信息。以后同一个家长账号可以继续添加其他孩子。</p>'
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">APPLICATION</span><h2>提交申请</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="steps"><span class="active">1 学生</span><i></i><span>2 意向</span><i></i><span>3 提交</span></div>
    <div class="modal-content" id="flow"><div class="selected-program"><div class="course-symbol ${course.color}">${course.icon}</div><div><strong>${course.title}</strong><span>${course.time}</span></div></div>
      ${studentPicker}
      <label class="field-label">学生姓名</label><input class="field-input" id="student-name" required placeholder="Student full name" value="${selectedStudent?.name || ''}">
      <label class="field-label">年级</label><input class="field-input" id="student-grade" required placeholder="Grade 1" value="${selectedStudent?.grade || ''}">
      <label class="field-label">生日</label><input class="field-input" id="student-birthdate" type="date" value="${selectedStudent?.birthdate || ''}">
      <label class="field-label">学校</label><input class="field-input" id="student-school" placeholder="Elementary school" value="${selectedStudent?.school || ''}">
      <label class="field-label">过敏 / 注意事项</label><input class="field-input" id="student-allergies" placeholder="None">
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button><button class="button primary wide" id="next">继续</button></div></div></div>`
}

function invoiceModal(invoice) {
  const app = invoice.applicationId ? S.applications.find((item) => item.id === invoice.applicationId) : null
  const locked = app && !canParentPay(app)
  const lineItems = invoice.items?.length ? invoice.items.map((item) => [item.description, '1', usd(item.amount)]) : [[invoice.item, '1', usd(invoice.total)]]
  return `<div class="modal-layer" id="modal"><div class="modal invoice-modal"><div class="modal-head no-print"><h2>Invoice</h2><button class="icon-button" data-close>×</button></div><div class="invoice-paper"><div class="invoice-brand">${brand()}<div><b>${invoice.id}</b><span>${invoice.status.toUpperCase()}</span></div></div><div class="invoice-meta"><div><small>BILL TO</small><strong>${invoice.parent}</strong><span>${invoice.student} · Family Account</span></div><div><small>DUE</small><strong>${invoice.due}</strong><span>${locked ? 'Payment locked' : 'Payment open'}</span></div></div>${table(lineItems, ['Description', 'Qty', 'Amount'])}<div class="invoice-total"><span>Total</span><b>${usd(invoice.total)}</b><span>Amount paid</span><b>${usd(invoice.paid)}</b><span>Amount due</span><b>${usd(Math.max(0, invoice.total - invoice.paid))}</b></div>${locked ? '<p class="tiny">付款尚未开放。请等待学校完成 Open Day 录取流程。</p>' : paymentPanel(invoice.total, invoice.id)}<footer><p>Thank you for learning and growing with us.</p><span>Glimmer Grove Academy · QuickPay/Zelle memo must include invoice id</span></footer></div><div class="modal-actions no-print"><button class="button secondary" data-close>关闭</button><button class="button primary" onclick="print()">打印 / 保存 PDF</button></div></div></div>`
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
  $('#password-update-form')?.addEventListener('submit', handlePasswordUpdate)
  $('[data-sign-out]')?.addEventListener('click', handleSignOut)
  $$('[data-page]').forEach((button) => button.onclick = () => { S.page = button.dataset.page; render() })
  $$('[data-toast]').forEach((button) => button.onclick = () => toast(button.dataset.toast))
  $('[data-menu]')?.addEventListener('click', () => $('.sidebar').classList.toggle('open'))
  $$('[data-thread]').forEach((button) => button.onclick = () => { S.thread = button.dataset.thread; render() })
  $('.composer')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const input = $('#msg')
    if (input.value.trim()) {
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
  $('#photos')?.addEventListener('change', (event) => {
    S.uploads.unshift(...[...event.target.files].slice(0, 6).map((file) => ({ name: file.name, url: URL.createObjectURL(file) })))
    render()
    toast('课堂内容已添加到演示相册')
  })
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
    if (S.authMode === 'forgot') {
      await sendPasswordReset(email)
      S.loading = false
      S.authMode = 'login'
      render()
      toast('重置密码邮件已发送，请检查邮箱')
      return
    }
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

async function handlePasswordUpdate(event) {
  event.preventDefault()
  const password = $('#new-password')?.value || ''
  const confirmPassword = $('#confirm-password')?.value || ''
  if (password !== confirmPassword) {
    toast('两次输入的密码不一致')
    return
  }
  try {
    S.loading = true
    render()
    await updateCurrentUserPassword(password)
    await signOutParent()
    S.user = null
    S.loading = false
    S.authMode = 'login'
    window.history.replaceState({}, '', window.location.pathname)
    render()
    toast('密码已更新，请重新登录')
  } catch (error) {
    S.loading = false
    S.authMode = 'update-password'
    render()
    toast(error.message || '密码更新失败')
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
  if (!course) return

  let step = 1
  const draft = { student: {}, selectedStudentId: S.students[0]?.id || '', note: '', busService: false, includeBookFee: true }
  $$('[data-student-pick]').forEach((button) => {
    button.onclick = () => {
      const student = S.students.find((item) => item.id === button.dataset.studentPick)
      if (!student) return
      draft.selectedStudentId = student.id
      $('#student-name').value = student.name || ''
      $('#student-grade').value = student.grade || ''
      $('#student-birthdate').value = student.birthdate || ''
      $('#student-school').value = student.school || ''
      $$('[data-student-pick]').forEach((item) => item.classList.toggle('selected', item === button))
    }
  })
  $('[data-student-new]')?.addEventListener('click', () => {
    draft.selectedStudentId = ''
    $('#student-name').value = ''
    $('#student-grade').value = ''
    $('#student-birthdate').value = ''
    $('#student-school').value = ''
    $$('[data-student-pick]').forEach((item) => item.classList.remove('selected'))
  })
  $('#next').onclick = async () => {
    step += 1
    $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
    if (step === 2) {
      draft.student = {
        id: draft.selectedStudentId,
        fullName: $('#student-name')?.value.trim(),
        grade: $('#student-grade')?.value.trim(),
        birthdate: normalizeBirthdate($('#student-birthdate')?.value || ''),
        school: $('#student-school')?.value.trim(),
        allergies: $('#student-allergies')?.value.trim()
      }
      if (!draft.student.fullName || !draft.student.grade) {
        step = 1
        $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
        toast('请填写学生姓名和年级')
        return
      }
      $('#flow').innerHTML = `<h3>申请信息</h3><label class="check-row"><input id="bus" type="checkbox"><div><strong>需要学校接送</strong><span>Cactus Ranch Elementary · Open Day 时再确认路线</span></div></label><label class="check-row"><input id="book" type="checkbox" checked><div><strong>需要书本</strong><span>${course.bookFee ? `${usd(course.bookFee)} · 录取后计入账单` : '这门课没有书本费'}</span></div></label><label class="field-label">家长备注</label><textarea id="parent-note" class="demo-textarea" placeholder="孩子语言背景、学习目标、Open Day 可用时间..."></textarea>`
    } else if (step === 3) {
      draft.busService = $('#bus')?.checked || false
      draft.includeBookFee = $('#book')?.checked || false
      draft.note = $('#parent-note')?.value.trim() || '家长已提交申请，等待学校安排 Open Day。'
      $('#flow').innerHTML = `<div class="order-box"><h3>提交前确认</h3><div><span>${course.title}</span><b>申请</b></div><div><span>付款</span><b>暂不开放</b></div><hr><p class="tiny">提交后学校会安排 Open Day。管理员录取并点击“开放付款”后，系统才会生成 invoice 和 QuickPay/Zelle/Stripe 入口。</p></div>`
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
  const [id, action] = payload.split(':')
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
    confirm: 'enrolled'
  }
  const nextStatus = statusByAction[action]
  if (!nextStatus) return

  if (isProductionConnected) {
    try {
      if (action === 'openpay') {
        await openPaymentForApplication({ applicationId: id })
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
  if (action === 'openpay') {
    app.status = 'payment_open'
    app.paymentOpen = true
    const total = app.courseIds.reduce((sum, courseId) => {
      const course = courseById(courseId)
      return sum + (course?.price || 0) + (course?.bookFee || 0)
    }, 50)
    S.invoices.unshift({
      id: `INV-2026-${Math.floor(Math.random() * 9000 + 1000)}`,
      applicationId: app.id,
      parent: app.parent,
      student: app.student,
      item: '录取后首期账单（课程 + 书本 + 注册费）',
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

async function init() {
  if (!isProductionConnected) {
    S.loading = false
    render()
    return
  }

  try {
    const { user } = await getAuthState()
    S.user = user
    if (window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery')) {
      S.authMode = 'update-password'
    }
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
