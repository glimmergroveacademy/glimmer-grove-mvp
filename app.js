import {chineseCourseLevel,chineseLevelLabel,studentChineseLevels,filterStudentGroups} from './src/studentManagementFilters.js'
import {trialPending,trialDecisionDate,trialRegistrationAvailable,trialApplicationLabel} from './src/courseTrials.js'
import {courseApplicantCounts} from './src/courseApplicants.js'
import {paidCourseRegistrations,paidTransportStudentIds} from './src/registeredStudents.js'
import {studentMonthInvoiceNumber,invoiceNumberLabel,invoiceNumberMonth} from './src/invoiceNumbers.js'
import {studentTimetable,timetableStates} from './src/studentTimetable.js'
import {parentBillingOverview} from './src/parentBillingOverview.js'
import {applicationPaymentEnabled,invoicePaymentEnabled} from './src/paymentAvailability.js'
import {schoolInvitationStates,schoolInvitationPage} from './src/schoolParentInvitations.js'
import {creditReasonOptions,studentCreditBalance,studentCreditPage} from './src/studentCredits.js'
import {recentTransactionPage} from './src/billingTransactions.js'
import {chicagoMonth,monthlyRenewalGroups} from './src/monthlyBilling.js'
import { config, isProductionConnected } from './src/config.js'
import { registrationClosedMessage } from './src/registrationPolicy.js'
import {portalPageAvailable,visiblePortalNavigation,availablePortalPage} from './src/portalFeatures.js'
import { weekdayLabels, parseWeekdays, formatCourseSchedule } from './src/courseSchedule.js'
import {courseCapacity,parseCourseCapacity} from './src/courseCapacity.js'
import {courseFeeTypes,courseFees,selectedCourseFees,validateCourseFees} from './src/courseFees.js'
import { coursePricing, parseTuition } from './src/coursePricing.js'
import { copyableTermIds } from './src/courseCopy.js'
import { createCourseComparator, compareCourseGrades } from './src/courseSorting.js'
import { transportPricing, transportCharge, resolveTransportDestination } from './src/transportPricing.js'
import { transportWaitlistPositions, compareTransportRequests, transportRequestLabel } from './src/transportQueue.js'
import { childApplicationPage } from './src/childApplicationList.js'
import { invoiceAmountCents,combinedInvoiceLines,combinedInvoiceTotal,demoCombinedInvoiceDraft } from './src/combinedInvoices.js'
import { invoiceSchoolEin,invoiceSchoolAddress,validateInvoiceEnglish,invoiceVisibleItems } from './src/invoiceLanguage.js'
import { invoicePaper } from './src/invoiceTemplate.js'
import { invoiceEmailDraft,invoiceEmailSender } from './src/invoiceEmail.js'
import { invoiceEditorRows,validateInvoiceRows,invoiceWorkflowStatus,invoiceDeliveryStatus } from './src/invoiceEditing.js'
import { latestPublishedInvoices,publishedInvoiceModel,snapshotInvoiceDocument,versionMatchesInvoice,restoreInvoiceVersion,invoiceMonth,compareInvoiceTime } from './src/invoiceVersions.js'
import { accountRoles } from './src/portalRoles.js'
import { teacherDisplayName, teacherForCourse, teacherSenderDisplayName } from './src/teacherNames.js'
import { teacherRosterEnrollments, rosterStudentCount } from './src/teacherRoster.js'
import { parentProfileNeedsCompletion, parentProfileMissingFields, parentProfileValues, prepareParentAvatar, parentProfileVisitPending } from './src/parentProfile.js'
import { emptyEmergencyContact, validateEmergencyContacts, emergencyContactsComplete, studentEmergencyContacts, newChildEmergencyContacts, sameEmergencyContact, mergeProfileEmergencyContacts } from './src/emergencyContacts.js'
import { parentPermissionLabels, parentPermissionLabel, parentCanEdit, parentCanPay, childPermission } from './src/parentPermissions.js'
import { nextMondayISO, homeworkWeekISO, homeworkAccept, homeworkIsPublished, validateHomeworkFiles, validateHomeworkDetails } from './src/homework.js'
import { studentStampLabels,studentStampChanges,formatStudentStampTime,transportSchoolNames } from './src/studentAudit.js'
import { schoolLogoFor } from './src/schoolLogos.js'
import { summarizeParentRequests,latestSchoolMessages } from './src/parentDashboard.js'
import { gradeLabel,statusLabel,seatLabel,sectionLabel,errorLabel,paymentMethodLabel,seasonLabel } from './src/uiLabels.js'
import {
  ensureCurrentUserProfile,
  getAuthState,
  getPortalAccess,
  loadPortalData,
  saveCourse,
  courseDeletionSummary,
  confirmCourseDeletion,
  saveStudentProfile,
  studentDeletionSummary,
  confirmStudentDeletion,
  loadStudentProfileStamps,
  saveStudentAdminNotes,
  saveTeacher,
  saveMyTeacherProfile,
  saveMyParentProfile,
  saveMyEmergencyContacts,
  markMyParentProfileViewed,
  parentAvatarUrl,
  publishTeacherHomework,
  downloadTeacherHomework,
  saveTerm,
  getSupabase,
  signInParent,
  signInWithGoogle,
  signOutParent,
  signUpParent,
  registrationIsOpen,
  registrationEmailReady,
  setRegistrationOpen,
  addSchoolParentInvitation,
  sendSchoolParentInvitation,
  confirmManualPaymentForApplication,
  finalizeEnrollmentForApplication,
  saveTransportRequest,
  saveTransportDestination,
  sendCourseMessage,
  sendPortalMessage,
  submitParentApplication,
  resolveParentTrialApplication,
  changeStudentCourseAsAdmin,
  updateTransportRequestStatus,
  cancelTransportSeat,
  dropCourseApplication,
  previewCombinedInvoice,
  generateCombinedInvoice,
  invoiceGmailStatus,
  connectInvoiceGmail,
  createInvoiceEmailDraft,
  downloadInvoicePdf,
  downloadInvoiceVersionPdf,
  readInvoiceVersion,
  setInvoiceVersionVisibility,
  setInvoicePaymentVersion,
  deleteInvalidInvoiceVersion,
  updateApplicationAdminNotes,
  updateApplicationStatus,
  withdrawParentRequest,
  loadParentRequestHistory,
  reviseInvoice
} from './src/supabaseClient.js'

let courses = []

const weeklyHomework = []
let adminOverviewObserver

const urlParams = new URLSearchParams(window.location.search)
const routeOverrideAllowed = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
const urlRole = routeOverrideAllowed ? urlParams.get('role') : ''
const urlPage = routeOverrideAllowed ? urlParams.get('page') : ''
const requestedRole = urlRole || config.defaultRole
const initialRole = ['parent', 'teacher', 'admin'].includes(requestedRole) ? requestedRole : 'parent'
const initialPage = urlPage || config.defaultPage || (initialRole === 'admin' ? 'admin' : initialRole === 'teacher' ? 'teacher' : 'home')

const S = {
  registrationSettings: {open:isProductionConnected ? null : true},
  qaRegistrationReady: false,
  registrationError: '',
  registrationSaving: false,
  schoolParentInvitations: [],
  schoolParentInvitationError: '',
  schoolInvitationBusy: false,
  schoolInvitationQuery: '',
  schoolInvitationState: '',
  schoolInvitationPage: 0,
  role: initialRole,
  roles: initialRole === 'teacher' ? ['teacher', 'parent'] : [initialRole],
  page: initialPage,
  thread: '',
  termFilter: 'all',
  adminChildKey: '',
  adminApplicationView: 'children',
  adminApplicationCourseId: '',
  adminCampApplicationCourseId: '',
  adminChildSearch: '',
  adminChildPendingOnly: true,
  adminChildPage: 0,
  adminRecentApplicationPage: 0,
  adminShowDeletedStudents: false,
  adminStudentRegisteredOnly: true,
  adminStudentPage: 0,
  adminStudentFilters: {query:'',chineseGrade:'',publicGrade:'',school:''},
  transportSchoolFilter: '',
  combinedInvoicePreview: null,
  studentCreditPage: 0,
  creditSaving: false,
  billingTransactionPage: 0,
  billingTransactionQuery: '',
  billingTransactionStatus: 'all',
  applicationStudentId: '',
  courseStudentFilter: '',
  catalogFilters: {
    courses: { category: '', grade: '', query: '', sort: 'default', showDeleted: false },
    camp: { category: '', grade: '', query: '', sort: 'default', showDeleted: false }
  },
  enrollmentFilters: {
    courses: { name: '', grade: '', sort: 'default' },
    camp: { name: '', grade: '', sort: 'default' }
  },
  enrollmentPages: {courses:0,camp:0},
  courseApplicationCounts: {},
  courseApplicationCountsError: '',
  transportStudentId: '',
  transportSubmitting: false,
  transportFeedback: '',
  requestHistoryRecords: [],
  requestHistoryLoaded: false,
  requestHistoryBusy: false,
  requestHistoryMore: false,
  requestHistoryError: '',
  requestHistoryEpoch: 0,
  authMode: 'login',
  confirmationEmail: '',
  loading: isProductionConnected,
  user: null,
  parentAvatarUrl: '',
  parentAvatarDraft: null,
  parentAvatarBusy: false,
  parentProfileSaving: false,
  parentAvatarSequence: 0,
  parentInvitations: [],
  parentSharingAccounts: [],
  parentSharingError: '',
  studentPermissions: {},
  studentReviews: {},
  studentComanagers: {},
  studentComanagerError: '',
  adminReviewOverview: {reviews:[],latest_updates:[]},
  adminReviewError: '',
  studentAuditRecords: [],
  studentStampCache: {},
  homeworkPublishing: false,
  homeworkError: '',
  parentInvitationError: '',
  uploads: [],
  teachers: [],
  terms: [],
  profiles: [],
  payments: [],
  credits: [],
  creditError: '',
  enrollments: [],
  transportRequests: [],
  transportDestinations: [],
  destinationError: '',
  homework: weeklyHomework,
  portalMessages: [],
  messageError: '',
  students: [],
  studentNumberSequence: 0,
  applications: [],
  enrolled: [],
  invoices: [],
  invoiceVersions: [],
  messages: []
}

const labels = { parent: '家长端', teacher: '老师端', admin: '管理员' }
const nav = {
  parent: [['home', '⌂', '首页'], ['children', '👧', '孩子'], ['my-applications', '✓', '申请'], ['courses', '📚', '课程'], ['transport', '🚗', '校车'], ['camp', '⛺', '营队'], ['gallery', '✎', '作业'], ['messages', '◌', '消息'], ['billing', '$', '账单']],
  teacher: [['teacher', '▦', '工作台'], ['roster', '人', '学生'], ['messages', '◌', '消息'], ['teacher-profile', '⚙', '我的资料']],
  admin: [['admin', '▦', '总览'], ['applications', '✓', '申请'], ['courses', '📚', '课程'], ['transport', '🚗', '校车'], ['camp', '⛺', '营队'], ['terms', '🗓', '学期'], ['teachers', '👩‍🏫', '老师'], ['enrollments', '👥', '学生'], ['school-invitations', '✉', '家长邀请'], ['billing', '$', '财务'], ['backup', '⇩', '备份'], ['messages', '◌', '消息']]
}
const featureContext=()=>({environment:config.environment,role:S.role})
const parentPageEnabled=page=>portalPageAvailable(page,featureContext())
const isSignupPreviewEnvironment=()=>config.environment==='qa'&&!S.qaRegistrationReady
const messageBadgeCount = () => {
  // Read receipts are not tracked; message totals must not look like unread counts.
  if (S.role === 'parent') return 0
  if (S.role === 'teacher') return S.messages.filter((message) => String(message[0]).startsWith('course:')).length
  if (isProductionConnected) return S.role === 'admin'
    ? new Set(S.portalMessages.map((message) => message.parentId).filter(Boolean)).size
    : S.portalMessages.filter((message) => message.senderRole !== S.role).length
  return S.messages.filter((message) => S.role === 'admin' || message[5] !== S.role).length
}
const navMessageBadge = () => {
  const count = messageBadgeCount()
  return count ? `<i>${count}</i>` : ''
}

const applicationLabels = {
  submitted: ['申请已提交', 'pending'],
  under_review: ['学校审核中', 'pending'],
  accepted: ['已录取', 'paid'],
  waitlisted: ['候补', 'pending'],
  declined: ['暂不录取', 'pending'],
  payment_open: ['待付款', 'paid'],
  invoiced: ['账单已生成', 'pending'],
  paid: ['已付款', 'paid'],
  enrolled: ['报名完成', 'paid'],
  withdrawn: ['已撤回', 'pending']
}

const normalizeSchoolName = (school = '') => {
  if (schoolLogoFor(school)) return schoolLogoFor(school).name
  const aliases = {
    'Cactus Ranch': 'Cactus Ranch Elementary',
    'Great Oaks': 'Great Oak'
  }
  return aliases[school] || school
}

const splitStudentName = (name = '') => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) return { firstName: parts[0] || '', lastName: '' }
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts.at(-1) }
}

const createDemoParentUser = ({ email, fullName, phone }) => ({
  id: `demo-parent-${(email || 'parent').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  email,
  user_metadata: {
    full_name: fullName || email?.split('@')[0] || 'Demo Parent',
    phone: phone || ''
  }
})

const demoStorageKey = 'glimmer-grove-demo-state-v10'
const legacyDemoStorageKeys = ['glimmer-grove-demo-state-v1', 'glimmer-grove-demo-state-v2', 'glimmer-grove-demo-state-v3', 'glimmer-grove-demo-state-v4', 'glimmer-grove-demo-state-v5', 'glimmer-grove-demo-state-v6', 'glimmer-grove-demo-state-v7', 'glimmer-grove-demo-state-v8', 'glimmer-grove-demo-state-v9']
const previousDemoStorageKey = ''
const demoStateFields = ['studentNumberSequence','students', 'teachers', 'applications', 'transportRequests', 'transportDestinations', 'invoices', 'invoiceVersions', 'enrolled', 'payments', 'enrollments', 'messages', 'homework', 'terms', 'credits', 'profiles', 'studentPermissions', 'studentReviews', 'studentComanagers', 'parentSharingAccounts','adminReviewOverview','studentAuditRecords','requestHistoryRecords']

function loadDemoState() {
  if (isProductionConnected) return
  try {
    legacyDemoStorageKeys.forEach((key) => localStorage.removeItem(key))
    const current = localStorage.getItem(demoStorageKey)
    const previous = localStorage.getItem(previousDemoStorageKey)
    const saved = JSON.parse(current || previous || '{}')
    const migratedFromPrevious = !current && Boolean(previous)
    if (migratedFromPrevious && Array.isArray(saved.applications)) {
      saved.applications = saved.applications.map((app) => (
        ['withdrawn', 'declined'].includes(app.status)
          ? { ...app, status: 'submitted', paymentOpen: false, notes: '申请已提交，等待学校审核。' }
          : app
      ))
      saved.invoices = []
      saved.enrolled = []
    }
    applyDemoSnapshot(saved)
    if (!Array.isArray(S.homework)) S.homework = weeklyHomework
    S.homework = S.homework.map((homework) => (
      [
        '朗读课文第 3 页两遍，练习“秋、月、家、爱”四个字，并请家长签名。',
        '完成数感练习 1-2 页：10 以内加减、找规律、用图形解释答案。'
      ].includes(homework.summary)
        ? { ...homework, summary: '' }
        : homework
    ))
    if (Array.isArray(saved.courses)) courses = saved.courses
    if (migratedFromPrevious) {
      localStorage.removeItem(previousDemoStorageKey)
      saveDemoState()
    }
  } catch {
    localStorage.removeItem(demoStorageKey)
  }
}

function saveDemoState() {
  if (isProductionConnected) return
  try {
    const payload = demoStateFields.reduce((state, field) => {
      state[field] = S[field]
      return state
    }, { courses, savedAt: new Date().toISOString() })
    localStorage.setItem(demoStorageKey, JSON.stringify(payload))
  } catch {
    toast('本地浏览器存储不可用，刷新后 demo 数据可能丢失')
  }
}

function applyDemoSnapshot(saved = {}) {
  if(Number.isSafeInteger(saved.studentNumberSequence) && saved.studentNumberSequence>=0) S.studentNumberSequence=saved.studentNumberSequence
  demoStateFields.forEach((field) => {
    if (Array.isArray(saved[field])) S[field] = saved[field]
    if (['studentPermissions','studentReviews','studentComanagers','adminReviewOverview'].includes(field) && saved[field] && typeof saved[field] === 'object' && !Array.isArray(saved[field])) S[field] = saved[field]
  })
  if (Array.isArray(saved.courses)) courses = saved.courses
}

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => Array.from(document.querySelectorAll(selector))
const usd = (amount) => '$' + amount.toFixed(2)
const root = $('#root')
const payLabel = () => config.paymentMode === 'stripe' ? 'Stripe 银行卡支付' : config.paymentMode === 'zelle' ? 'Zelle' : ''
const courseById = (id) => courses.find((course) => course.id === id)
const courseTeacherName = (course) => { const name=teacherDisplayName(teacherForCourse(S.teachers,course),S.role,course?.teacher || '待定');return name==='TBD' ? '待定' : name }
const courseIsDeleted = (course) => Boolean(course?.deletedAt || course?.deleted_at || course?.status === 'deleted')
const isCamp = (course) => String(course?.cat || '').toLowerCase() === 'camp'
const catalogKey = () => S.page === 'camp' ? 'camp' : 'courses'
const catalogFilters = () => S.catalogFilters[catalogKey()]
const courseVisualByCategory = (category) => ({
  数学: ['数', 'sage'],
  美术: ['艺', 'terracotta'],
  舞蹈: ['舞', 'moon'],
  音乐: ['乐', 'moon'],
  阅读: ['读', 'sage'],
  课后班: ['拾', 'terracotta'],
  Camp: ['月', 'moon']
})[category] || ['文', 'sun']
const courseVisual = (course = {}) => {
  const [icon, color] = courseVisualByCategory(course.cat || course.category)
  return { icon, color }
}
const courseDisplayTitle = (course) => {
  if (!course) return ''
  if (course.title) return course.title
  if (course.cat === '中文') return '马立平中文'
  if (course.cat === '数学') return '新加坡数学'
  if (course.cat === 'Camp' && /中秋/i.test(course.title)) return '中秋(09/21/2026) Day Camp'
  return course.title
}
const courseDisplayTime = (course) => {
  if (!course) return ''
  return formatCourseSchedule(course)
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
  'Grade 5': 'Grade 5',
  幼儿园: 'Kindergarten',
  一年级: 'Grade 1',
  二年级: 'Grade 2',
  三年级: 'Grade 3',
  四年级: 'Grade 4',
  五年级: 'Grade 5'
})[grade] || grade || ''
const applicationPaymentPreference = (app) => app.paymentPreference || app.notes?.match(/付款偏好[:：]\s*([^\n]+)/)?.[1]?.trim() || ''
const inferredPaymentPlan = (app) => {
  const invoice=availableInvoices().find(item=>item.status!=='void' && (item.applicationId===app.id || item.applicationIds?.includes(app.id)))
  const tuition=invoice?.items?.find(item=>item.applicationId===app.id && item.source?.component==='tuition')
  return tuition ? (String(tuition.source?.period_key || '').startsWith('full-semester') || ['整学期','Full Semester'].includes(tuition.billingPeriod) ? 'semester' : 'monthly') : app.paymentPlan || (invoice?.item?.toLowerCase().includes('monthly') ? 'monthly' : '')
}
const paymentPlanLabel = (app) => inferredPaymentPlan(app) === 'monthly' ? '月付' : inferredPaymentPlan(app) === 'semester' ? '整学期' : ''
const courseEligibleGrades = (course = {}) => [...new Set((course.eligibleGrades || []).map(normalizeGradeLabel).filter(Boolean))]
const courseFitsStudent = (course, student) => !courseEligibleGrades(course).length || courseEligibleGrades(course).includes(normalizeGradeLabel(student?.grade))
const courseAllowsMonthly = (course) => Boolean(course) && !courseIsDeleted(course) && coursePricing(course).monthly != null
const courseSemesterTuition = (course, months = course?.billingMonths || 4.5) => coursePricing(course || {}, months).semester
const courseMonthlyTuition = (course) => coursePricing(course || {}).monthly ?? 0
const courseStatus = (course = {}) => courseIsDeleted(course) ? 'deleted' : String(course.status || 'open').toLowerCase()
const applicationHasDeletedCourse = (app) => Boolean(app?.courseIds?.some((id) => courseIsDeleted(courseById(id))))
const invoiceHasDeletedCourse = (invoice) => {
  if (!invoice) return false
  const appIds = invoice.applicationIds || [invoice.applicationId]
  return S.applications.some((app) => appIds.includes(app.id) && applicationHasDeletedCourse(app))
    || S.enrollments.some((item) => item.id === invoice.enrollmentId && courseIsDeleted(courseById(item.courseId)))
}
const activeTransportForStudent = (studentId) => S.transportRequests.find((request) => request.studentId === studentId && ['approved', 'active'].includes(request.status))
const termBillingMonths = (termId) => {
  const term = S.terms.find((item) => item.id === termId)
  return Number(term?.billing_months || term?.billingMonths || 4.5)
}
const applicationBillingMonths = (app) => Number(app?.billingMonths || termBillingMonths(app?.termId) || 4.5)
const applicationAllowsMonthly = (app) => app.courseIds.some((courseId) => courseAllowsMonthly(courseById(courseId))) || transportPricing(activeTransportForStudent(app.studentId) || {}).monthly != null
function captureDemoInvoiceVersions() {
  for(const invoice of S.invoices) {
    invoice.items?.forEach(item=>{item.id ||= crypto.randomUUID()})
    const document=snapshotInvoiceDocument(invoice)
    const previous=S.invoiceVersions.filter(v=>v.invoiceId===invoice.id).sort((a,b)=>b.versionNumber-a.versionNumber)[0]
    const serialized=JSON.stringify(document)
    if(invoice.versionState===serialized)continue
    if(previous && JSON.stringify(previous.document)===serialized){invoice.currentVersionId=previous.id;invoice.versionState=serialized;invoice.versionStateRevision=invoice.revision || 1;continue}
    const old=S.invoiceVersions.find(v=>v.id===invoice.currentVersionId) || previous
    const edited=!old || (invoice.versionStateRevision ?? old.document?.revision ?? 1)!==(invoice.revision || 1)
    const version={id:crypto.randomUUID(),invoiceId:invoice.id,versionNumber:(previous?.versionNumber || 0)+1,document,total:document.total,status:document.status,isPublished:false,createdAt:new Date().toISOString(),publishedAt:null,billingMonth:invoiceNumberMonth(invoice) || invoice.billingMonth || invoiceMonth(invoice),isEin:document.snapshot?.show_ein===true}
    S.invoiceVersions.unshift(version)
    invoice.currentVersionId=version.id;invoice.versionState=serialized;invoice.versionStateRevision=invoice.revision || 1
    if(edited && !['draft','void'].includes(invoice.status) && version.billingMonth){
      if(old && version.isEin){const payment=invoice.paymentVersionId;restoreInvoiceVersion(invoice,old);invoice.paymentVersionId=payment}
      else {S.invoiceVersions.filter(v=>v.invoiceId===invoice.id && v.id!==version.id).forEach(v=>{v.isPublished=false;v.publishedAt=null});invoice.paymentVersionId=version.id}
      version.isPublished=true;version.publishedAt=version.firstPublishedAt=new Date().toISOString()
    }
  }
}
function parentInvoiceVersions() {
  if(isProductionConnected) return S.invoiceVersions.filter(v=>!v.deletedAt).sort(compareInvoiceTime)
  const students=new Set(S.students.filter(student=>student.parentId===S.user?.id || S.studentPermissions?.[student.id]).map(student=>student.id))
  return S.invoiceVersions.filter(v=>v.isPublished && !v.deletedAt && students.has(v.document?.studentId)).map(v=>{
    const current=S.invoices.find(invoice=>invoice.id===v.invoiceId),matches=current && versionMatchesInvoice(v,current)
    return {...v,isPaymentVersion:current?.paymentVersionId===v.id,payable:Boolean(matches && current?.paymentVersionId===v.id && !['paid','void','draft'].includes(current.status)),currentBalance:matches ? Math.max(0,current.total-(current.paid || 0)) : null}
  }).sort(compareInvoiceTime)
}
function availableInvoices() {
  if(S.role==='parent' && !isProductionConnected)return latestPublishedInvoices(parentInvoiceVersions())
  for(const invoice of S.invoices) if(S.role==='admin'){invoice.versionNumber=S.invoiceVersions.find(v=>v.id===invoice.currentVersionId)?.versionNumber || Math.max(1,...S.invoiceVersions.filter(v=>v.invoiceId===invoice.id && !v.deletedAt).map(v=>v.versionNumber));invoice.billingMonth=S.invoiceVersions.filter(v=>v.invoiceId===invoice.id && !v.deletedAt && v.billingMonth).sort((a,b)=>b.versionNumber-a.versionNumber)[0]?.billingMonth || ''}
  return [...S.invoices].sort(compareInvoiceTime)
}
const invoiceForApplication = (app) => {
  const linked=availableInvoices().filter(invoice=>invoice.status!=='void' && (invoice.applicationId===app?.id || invoice.applicationIds?.includes(app?.id)))
  return linked.find(invoice=>invoicePaymentEnabled(invoice,S.invoiceVersions)) || linked[0]
}
const invoiceDisplayNumber = invoiceNumberLabel
const invoicePaidForApplication = (app) => {
  const invoice = invoiceForApplication(app)
  return Boolean(invoice && (invoice.liveBalance===0 || invoice.status === 'paid' || (invoice.paid || 0) >= (invoice.total || 0)))
}
const invoicePeriodLabel = (invoice) => {
  const month=invoiceNumberMonth(invoice || {}) || (invoice?.billingMonth?invoiceMonth(invoice):/^\d{4}-(0[1-9]|1[0-2])$/.test(invoice?.periodKey || '')?invoice.periodKey:'')
  return month?month+' 月账单':invoice?.periodLabel || invoice?.snapshot?.term?.name || (invoice?.item?.includes('First month')?'首月混合账单':invoice?.item?.includes('Full semester')?'整学期账单':'账单')
}
const invoiceLineItems = (invoice) => invoiceVisibleItems(invoice || {}).length ? invoiceVisibleItems(invoice) : [{ description: invoice?.item || '账单总额', amount: invoice?.total || 0 }]
const transportInvoiceForRequest = (request) => {
  if (!request) return null
  const directInvoice = availableInvoices().find((invoice) => invoice.status!=='void' && invoice.transportRequestIds?.includes(request.id))
  if (directInvoice) return directInvoice
  if (request.replacesRequestId) return null
  const appIds = S.applications
    .filter((app) => app.studentId === request?.studentId)
    .map((app) => app.id)
  return availableInvoices().find((invoice) => (
    appIds.includes(invoice.applicationId)
    && /接送|校车/.test(invoice.item || '')
  ))
}
const transportPaymentBadge = (request) => {
  const invoice = transportInvoiceForRequest(request)
  if (!invoice) return '<span class="status pending">未开账单</span>'
  const paid = invoice.paid || 0
  const total = invoice.total || 0
  if (invoice.status === 'paid' || paid >= total) return '<span class="status paid">已付清</span>'
  if (paid > 0) return `<span class="status pending">部分支付 ${usd(paid)}</span>`
  return `<span class="status pending">${invoiceWorkflowStatus(invoice)}</span>`
}
const transportRequestPaid = (request) => {
  if(request.paymentState) return Boolean(request.paymentState.paid)
  const invoice = transportInvoiceForRequest(request)
  return Boolean(invoice && (invoice.status === 'paid' || (invoice.paid || 0) >= (invoice.total || 0)))
}
const nextMonthLabel = () => {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')} 月度提醒`
}
const nextMonthKey = () => chicagoMonth(new Date(),1)
const currentMonthKey = () => new Date().toISOString().slice(0, 7)
const currentMonthLabel = () => `${currentMonthKey()} 本月账单`
const invoicePeriodKey = (invoice) => invoice?.periodKey || invoice?.period_key || ''
const invoiceType = (invoice) => invoice?.invoiceType || invoice?.invoice_type || ''
const isMonthlyInvoiceForCurrentMonth = (invoice) => (
  invoice
  && (invoiceType(invoice) === 'monthly' || String(invoice.item || '').toLowerCase().includes('monthly'))
  && (invoicePeriodKey(invoice).startsWith(currentMonthKey()) || invoicePeriodKey(invoice) === 'month-1')
)
const monthlyRecurringAmount = (app) => {
  const courseTotal = app.courseIds.reduce((sum, courseId) => {
    const course = courseById(courseId)
    return sum + (courseAllowsMonthly(course) ? courseMonthlyTuition(course) : 0)
  }, 0)
  const transport = activeTransportForStudent(app.studentId)
  return courseTotal + (transport ? (transportPricing(transport).monthly ?? 0) : 0)
}
const estimatedMonthlyAmount = (app) => {
  const invoice = availableInvoices().find((item) => (
    (item.applicationId === app?.id || item.applicationIds?.includes(app?.id))
    && isMonthlyInvoiceForCurrentMonth(item)
  ))
  if (invoice?.item?.toLowerCase().includes('monthly')) return invoice.total || 0
  return monthlyRecurringAmount(app)
}
const parentEstimatedNextMonthDue = () => parentApplications()
  .filter((app) => ['accepted','payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status) && inferredPaymentPlan(app) === 'monthly')
  .reduce((sum, app) => sum + estimatedMonthlyAmount(app), 0)
const parentMonthlyBillingRows = () => parentApplications()
  .filter((app) => ['accepted','payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status) && inferredPaymentPlan(app) === 'monthly')
  .map((app) => {
    const invoice = availableInvoices().find((item) => (
      (item.applicationId === app.id || item.applicationIds?.includes(app.id))
      && isMonthlyInvoiceForCurrentMonth(item)
    ))
    const recurring = monthlyRecurringAmount(app)
    const balance = invoice ? Math.max(0, (invoice.total || 0) - (invoice.paid || 0)) : recurring
    const paid = invoice && (invoice.status === 'paid' || (invoice.paid || 0) >= (invoice.total || 0))
    const label = paid ? '本月已付' : invoice ? '本月待付' : '本月暂无新账单'
    const klass = paid ? 'paid' : invoice ? 'pending' : 'pending'
    const detail = invoice ? `${invoice.id} · ${invoicePeriodLabel(invoice)}` : '学校生成月度账单后会显示付款入口'
    return `<div class="monthly-billing-row"><div><strong>${app.student}</strong><span>${detail}</span></div><div><b>${usd(balance)}</b><i class="status ${klass}">${label}</i></div></div>`
  })
const appReadyForBilling = (app) => !trialPending(app) && ['accepted', 'payment_open'].includes(app.status) && !invoiceForApplication(app) && !app.courseIds.some((id) => courseIsDeleted(courseById(id)))
const transportReadyForBilling = (request) => !request.supersededAt && !isDeletedChild(request.studentId) && ['approved', 'active'].includes(request.status) && !transportInvoiceForRequest(request)
const preferredBillingPlan = (app) => applicationPaymentPreference(app) === '按月支付' && applicationAllowsMonthly(app) ? 'monthly' : 'semester'
const appInvoiceItems = (app, plan = preferredBillingPlan(app)) => {
  const months = applicationBillingMonths(app)
  const items = app.courseIds.map((courseId) => {
    const course = courseById(courseId)
    const amount = plan === 'monthly' && courseAllowsMonthly(course) ? courseMonthlyTuition(course) : courseSemesterTuition(course, months)
    return { description: `${courseDisplayTitle(course)} ${plan === 'monthly' && courseAllowsMonthly(course) ? '月学费' : '学期学费'}`, amount }
  })
  if (plan === 'semester') {
    app.courseIds.forEach((courseId) => {
      const course = courseById(courseId)
      for(const fee of courseFees(course)) if(app['include'+fee.key[0].toUpperCase()+fee.key.slice(1)+'Fee']===true || fee.key==='book' && app.includeBookFee!==false) items.push({description:courseDisplayTitle(course)+' '+fee.label,amount:fee.amount})
    })
  }
  return items
}
const transportInvoiceItem = (request, plan) => ({ description: `${request.student} 校车服务 ${plan === 'monthly' && transportPricing(request).monthly != null ? '月度校车费' : '学期校车费'}`, amount: transportCharge(request, plan) })
const combinedBillingGroups = () => {
  const groups=new Map()
  const ensure=(item)=>{
    const termId=item.termId || S.transportDestinations.find(d=>d.id===item.destinationId)?.term_id,term=S.terms.find(t=>t.id===termId)
    if(!item.studentId || !term)return null
    const start=(term.starts_on || term.startsOn || '').slice(0,7),end=(term.ends_on || term.endsOn || '').slice(0,7)
    const month=start && end ? [start,chicagoMonth(),end].sort()[1] : chicagoMonth()
    const camp=Boolean(item.courseIds?.length && item.courseIds.every(id=>isCamp(courseById(id))))
    const key=`${item.studentId}:${termId}:${month}${camp?':camp':''}`
    if(!groups.has(key))groups.set(key,{key,parentId:item.parentId,parent:item.parent,studentId:item.studentId,student:item.student,termId,month,plan:'pending',apps:[],transports:[],initialApps:[],initialTransports:[],renewalLines:[]})
    return groups.get(key)
  }
  S.applications.filter(appReadyForBilling).forEach(app=>{if(!app.supersededAt && !app.droppedAt && !isDeletedChild(app.studentId)){const group=ensure(app);if(group){group.apps.push(app);group.initialApps.push(app)}}})
  S.transportRequests.filter(transportReadyForBilling).forEach(bus=>{const group=ensure(bus);if(group){group.transports.push(bus);group.initialTransports.push(bus)}})
  const renewals=monthlyRenewalGroups({applications:S.applications,transports:S.transportRequests,students:S.students,courses,terms:S.terms,invoices:S.invoices,month:nextMonthKey(),termId:activeTerm()?.id})
  for(const renewal of renewals){
    if(!groups.has(renewal.key))groups.set(renewal.key,{...renewal,plan:'pending',initialApps:[],initialTransports:[]})
    else {const group=groups.get(renewal.key);group.apps.push(...renewal.apps);group.transports.push(...renewal.transports);group.renewalLines.push(...renewal.renewalLines)}
  }
  return [...groups.values()].filter(g=>g.apps.length || g.transports.length).map(group=>{
    const student=S.students.find(s=>s.id===group.studentId)
    const hasInvoice=S.invoices.some(i=>i.studentId===group.studentId && i.number===`${student?.studentNumber}-${group.month.replace('-','')}`)
    // Keep the existing administrator plan selector for a first invoice.
    if(!group.renewalLines.length && !hasInvoice)group.plan='preferred'
    return group
  })
}
const billingReminderCard = () => {
  const amount = parentEstimatedNextMonthDue()
  const rows = parentMonthlyBillingRows()
  return `<section class="billing-reminder card">
    <div>
      <span class="eyebrow">${nextMonthLabel()}</span>
      <strong>下个月预计应付金额 ${usd(amount)}</strong>
      <p>预计月费 ${usd(amount)} · 正式金额以月度账单为准</p>
    </div>
    ${rows.length ? `<div class="monthly-billing-list"><span>${currentMonthLabel()}</span>${rows.join('')}</div>` : ''}
    <button class="button secondary" data-page="billing">查看账单</button>
  </section>`
}
const appLabel = (status) => applicationLabels[status] || [status, 'pending']
const parentAppLabel = (status,droppedAt=null) => {
  if(droppedAt) return ['已退课','pending']
  if (status === 'withdrawn') return ['已撤回','pending']
  if (['paid', 'enrolled'].includes(status)) return ['付款已完成', 'paid']
  if (['payment_open', 'invoiced'].includes(status)) return ['已通过审核', 'paid']
  if (['accepted'].includes(status)) return ['已通过审核', 'paid']
  if (status === 'waitlisted') return ['候补', 'pending']
  if (status === 'declined') return ['未通过', 'pending']
  if (status === 'under_review') return ['学校审核中', 'pending']
  return ['申请已提交', 'pending']
}
const adminAppLabel = (status) => {
  return [statusLabel(status),['accepted','payment_open','paid','enrolled'].includes(status) ? 'paid' : 'pending']
}
const adminStatusLabel = (app) => {
  if(app.droppedAt) return ['已退课','pending']
  const [label, labelClass] = adminAppLabel(app.status)
  const plan = ['accepted','payment_open', 'invoiced', 'paid'].includes(app.status) ? paymentPlanLabel(app) : ''
  return [`${label}${plan ? `(${plan})` : ''}${app.isTrial?' · '+trialApplicationLabel(app):''}`, labelClass]
}
const canParentPay = (app) => !trialPending(app) && applicationPaymentEnabled(app,invoiceForApplication(app),S.invoiceVersions) && canPayChild(app.studentId) && !isDeletedChild(app.studentId) && !applicationHasDeletedCourse(app)
const parentSchoolStatus = (app) => {
  if(app.status!=='withdrawn' && invoicePaidForApplication(app)) return '付款已完成'
  if(canParentPay(app))return '待付款'
  return parentAppLabel(app.status,app.droppedAt)[0]
}
const parentApplicationNote = (app) => {
  if(trialPending(app) && app.status==='accepted')return '试课已通过，暂不为这门课程开票。学期开始满两周后，请选择确认注册或退课；确认注册后仍需学校重新审核。'
  if(app.trialConfirmedAt && app.status==='submitted')return '已确认注册，正在等待学校重新审核；审核通过后由学校安排账单。'
  if(app.droppedAt) return '学校已办理退课，原申请、报名和账单历史已保留。'
  if (app.status==='withdrawn') return '此申请已撤回，历史记录已保留。'
  if (isDeletedChild(app.studentId)) return '孩子档案已移除，此申请仅供查看历史记录。'
  if (applicationHasDeletedCourse(app)) return '相关课程已标记为已删除，此申请仅供查看历史记录。'
  if (invoicePaidForApplication(app) && app.status !== 'enrolled') return '付款已确认，等待学校最终确认入班。'
  if (app.status === 'submitted') return '申请已提交，等待学校审核。'
  if (app.status === 'under_review') return '学校正在审核申请，如需补充信息会主动联系你。'
  if (canParentPay(app)) return '学校已发布用于付款的账单，请查看账单并完成付款。'
  if (['accepted','payment_open','invoiced'].includes(app.status)) return '申请已通过。学校公开并指定付款账单后，即可查看付款信息。'
  if (app.status === 'waitlisted') return '已进入候补名单，暂不开放付款。'
  if (app.status === 'declined') return '学校仍在综合评估和排班中，付款暂未开放。'
  if (['paid', 'enrolled'].includes(app.status)) return '付款已确认，报名已完成。'
  return '申请已提交。学校会在有更新时通知你。'
}
const parentNextAction = (app) => {
  if(trialPending(app) && app.status==='accepted') {
    const term=S.terms.find(term=>term.id===app.termId)
    return trialRegistrationAvailable(app,term)?'请选择确认注册或退课':`${trialDecisionDate(term) || '学期开始满两周后'}可确认注册；目前暂不开票`
  }
  if(app.droppedAt) return '已退课；如需再次报名，可重新提交申请。'
  if (app.status==='withdrawn') return '如需报名，可重新提交申请。'
  if (isDeletedChild(app.studentId)) return '孩子档案已移除，相关操作已关闭。'
  if (applicationHasDeletedCourse(app)) return '相关课程已删除，当前仅可查看历史记录。'
  if (invoicePaidForApplication(app) && app.status !== 'enrolled') return '下一步：等待学校确认入班'
  if (canParentPay(app)) return '下一步：完成付款'
  if (['paid', 'enrolled'].includes(app.status)) return '下一步：等待开课通知'
  if (app.status === 'submitted') return '下一步：等待学校审核'
  if (app.status === 'under_review') return '下一步：等待学校审核'
  if (['accepted','payment_open','invoiced'].includes(app.status)) return '下一步：等待学校发布付款账单'
  if (app.status === 'waitlisted') return '下一步：等待候补通知'
  if (app.status === 'declined') return '下一步：等待学校通知'
  return '下一步：等待学校通知'
}
const hasActiveCourseApplication = (studentId, courseId) => parentApplications().some((app) => app.studentId === studentId && app.courseIds.includes(courseId) && !['withdrawn','declined'].includes(app.status))
const activeApplicationForStudentTerm = (studentId, termId = activeTerm()?.id, courseId) => S.applications.find((app) => (
  app.studentId === studentId
  && !app.supersededAt && (!courseId || app.courseIds.includes(courseId))
  && (app.termId || activeTerm()?.id) === termId
  && !['withdrawn', 'declined', 'enrolled'].includes(app.status)
))
const parentProgress = (app) => {
  if(trialPending(app) && app.status==='accepted')return [
    {label:'提交试课申请',state:'done',note:'已完成'},
    {label:'学校试课审核',state:'done',note:'已通过'},
    {label:'家长确认注册',state:'current',note:'满两周后确认注册或退课'},
    {label:'正式申请复审',state:'locked',note:'复审通过后安排账单'}
  ]
  const status = app?.status==='enrolled' ? 'enrolled' : app?.status!=='withdrawn' && invoicePaidForApplication(app) ? 'paid' : app?.status
  const order = ['submitted', 'accepted', 'payment_open', 'paid']
  const normalized = status === 'enrolled' ? 'paid' : status === 'invoiced' ? 'payment_open' : status
  const reviewStatuses = ['submitted', 'under_review']
  const index = reviewStatuses.includes(status) ? 0 : order.indexOf(normalized)
  return [
    { label: '提交申请', state: status ? 'done' : 'current', note: status ? '已完成' : '待提交' },
    { label: '学校审核', state: index > 0 ? 'done' : status ? 'current' : 'locked', note: index > 0 ? '已完成' : '审核中' },
    { label: '账单付款', state: canParentPay(app) ? 'current' : ['paid','enrolled'].includes(status) ? 'done' : 'locked', note: canParentPay(app) ? '待付款' : ['paid','enrolled'].includes(status) ? '已完成' : '待学校发布付款账单' },
    { label: '确认入学', state: status==='enrolled' ? 'done' : status==='paid' ? 'current' : 'locked', note: status==='enrolled' ? '已完成' : status==='paid' ? '待学校确认' : '未完成' }
  ]
}
const activeParentEmail = () => S.user?.email || 'shenshiqian@outlook.com'
const ownParentProfile = () => S.user ? S.profiles.find((profile) => profile.id === S.user.id) : null
const permissionForChild = id => childPermission(S.students.find(child => child.id === id), S.user?.id, S.studentPermissions)
const isDeletedChild = id => Boolean(S.students.find(child => child.id === id)?.deletedAt)
const activeChildren = () => S.students.filter(child => !child.deletedAt)
const canEditChild = id => !isDeletedChild(id) && (S.role !== 'parent' || parentCanEdit(permissionForChild(id)))
const canPayChild = id => !isDeletedChild(id) && (S.role !== 'parent' || parentCanPay(permissionForChild(id)))
const canDeleteChild = child => Boolean(S.user && child && !child.deletedAt && (child.parentId === S.user.id || S.role === 'admin'))
const currentReviewTerm = () => isProductionConnected ? S.terms.find(term => term.status === 'active') : activeTerm()
const studentNeedsTermReview = (student,term = currentReviewTerm()) => Boolean(term && (!S.studentReviews[`${student?.id}:${term.id}`] || !student?.pediatrician?.trim() || !student?.pediatricianPhone?.trim() || !student?.allergies?.trim()))
function openStudentTermReview(student) {
  if (!student || !canEditChild(student.id)) return toast('请由有管理权限的家长确认孩子资料')
  $('#modal')?.remove()
  document.body.insertAdjacentHTML('beforeend',studentModal(student))
  modalBind()
  toast('报名前请核对并保存孩子的本学期资料')
}
const permissionOptions = selected => Object.entries(parentPermissionLabels).map(([value,label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('')
const activeParentName = () => ownParentProfile()?.full_name || S.user?.user_metadata?.full_name || S.user?.email?.split('@')[0] || 'Ian / Shiqian'
const initials = (text) => (text || 'GG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
const defaultPageForRole = (role) => role === 'admin' ? 'admin' : role === 'teacher' ? 'teacher' : 'home'

function applyPortalIdentity(profile, preserveRole = false) {
  S.roles = accountRoles(profile)
  if (!preserveRole || !S.roles.includes(S.role)) {
    S.role = profile.defaultRole || S.roles[0] || 'parent'
    S.page = defaultPageForRole(S.role)
  }
}

function applyLocalRouteOverride({ includePage = false } = {}) {
  if (!routeOverrideAllowed) return
  const params = new URLSearchParams(window.location.search)
  const nextRole = params.get('role')
  const nextPage = params.get('page')
  if (['parent', 'teacher', 'admin'].includes(nextRole) && (!isProductionConnected || S.roles.includes(nextRole))) S.role = nextRole
  if (includePage && nextPage) S.page = nextPage
}
const currentTeacher = () => S.teachers.find((teacher) => teacher.active && (S.user?.id && teacher.profile_id === S.user.id || !isProductionConnected && S.user?.email && teacher.email?.toLowerCase() === S.user.email.toLowerCase()))
const teacherCourses = () => {
  const teacher = currentTeacher()
  return teacher ? courses.filter((course) => !courseIsDeleted(course) && course.teacherId === teacher.id) : []
}
const teacherEnrollments = () => teacherRosterEnrollments(currentTeacher(), courses, S.enrollments.filter(item => !isDeletedChild(item.studentId)))
const adminMessageThreadId = (parentId = S.user?.id || 'demo-parent') => `admin:${parentId}`
const schoolSenderNames = ['学校管理员', '招生办公室', 'Office']
const messageSideFromRole = (role) => ['admin', 'teacher'].includes(role) ? 'school' : 'parent'
const inferLocalMessageRole = (message) => {
  if (message?.[5]) return message[5]
  const sender = message?.[1] || ''
  if (schoolSenderNames.some((name) => sender.includes(name)) || sender.includes('老师')) return 'admin'
  return message?.[4] && ['admin', 'teacher'].includes(S.role) ? S.role : 'parent'
}
const localMessageBubble = (message) => {
  const role = inferLocalMessageRole(message)
  const side = messageSideFromRole(role)
  const name = role === 'teacher' ? teacherSenderDisplayName(S.teachers, { senderId: message[6], senderName: message[1] }, S.role) : message[1]
  return `<div class="message ${side}"><small>${escapeHtml(name || '')} · ${message[2]}</small><p>${message[3]}</p></div>`
}
const portalMessageBubble = (message) => {
  const side = messageSideFromRole(message.senderRole || (message.senderId === S.user?.id ? S.role : 'parent'))
  const name = message.senderRole === 'teacher' ? teacherSenderDisplayName(S.teachers, message, S.role) : message.senderName
  return `<div class="message ${side}"><small>${escapeHtml(name || '')} · ${message.timeLabel}</small><p>${message.body}</p></div>`
}
const parentConversationTitle = (parentId, fallbackParent = '家长') => {
  const children = S.students
    .filter((student) => student.parentId === parentId)
    .map((student) => student.name)
    .filter(Boolean)
  const appChildren = S.applications
    .filter((app) => app.parentId === parentId)
    .map((app) => app.student)
    .filter(Boolean)
  const childText = [...new Set([...children, ...appChildren])].join(' / ')
  const profile = S.profiles?.find((item) => item.id === parentId)
  const relatedApp = S.applications.find((app) => app.parentId === parentId)
  const usefulFallback = ['家长', 'Parent', ''].includes(fallbackParent || '') ? '' : fallbackParent
  const parentName = usefulFallback || profile?.full_name || profile?.email || relatedApp?.parent || relatedApp?.parentEmail || '家长'
  return childText ? `${childText} - ${parentName}` : parentName
}
const messageThreads = () => {
  const currentTerm = activeTerm()
  const courseInCurrentTerm = (course) => !currentTerm?.id || !course.termId || course.termId === currentTerm.id
  const courseThreads = (S.role === 'admin' ? courses : S.role === 'teacher' ? teacherCourses() : (() => {
    const ids = [...new Set(parentApplications().flatMap((app) => app.courseIds))]
    return ids.map(courseById).filter(Boolean)
  })()).filter((course) => !courseIsDeleted(course) && courseInCurrentTerm(course)).map((course) => ({
    id: `course:${course.id}`,
    type: 'course',
    title: courseDisplayTitle(course),
    subtitle: `${escapeHtml(courseTeacherName(course))} · 班级群消息`,
    icon: courseVisual(course).icon || courseDisplayTitle(course)[0] || '班',
    course
  }))
  if (S.role === 'teacher') return courseThreads
  if (S.role === 'admin') {
    const parentProfiles = S.profiles.filter((profile) => ['parent', 'teacher'].includes(profile.role))
    const parentIds = [...new Set([
      ...parentProfiles.map((profile) => profile.id),
      ...S.students.map((student) => student.parentId).filter(Boolean),
      ...S.applications.map((app) => app.parentId).filter(Boolean),
      ...S.messages.filter((message) => String(message[0]).startsWith('admin:')).map((message) => message[0].slice(6))
    ])]
    const adminThreads = parentIds.map((parentId) => {
      const latest = [...S.messages].reverse().find((message) => message[0] === adminMessageThreadId(parentId))
      const profile = parentProfiles.find((item) => item.id === parentId)
      return {
        id: adminMessageThreadId(parentId),
        type: 'admin',
        title: parentConversationTitle(parentId, profile?.full_name),
        subtitle: latest?.[3] || '招生办公室对话',
        icon: '招'
      }
    })
    return [...adminThreads, ...courseThreads]
  }
  return [{
    id: adminMessageThreadId(),
    type: 'admin',
    title: '招生办公室',
    subtitle: '还没有报名课程也可以联系学校',
    icon: '招'
  }, ...courseThreads]
}
const classMessageSenderName = () => S.role === 'teacher' ? currentTeacher()?.full_name || '老师' : S.role === 'admin' ? '学校管理员' : activeParentName()
const termMatches = (item) => S.termFilter === 'all' || !item.termId || item.termId === S.termFilter
const filteredApplications = () => S.applications.filter(app=>!app.supersededAt && termMatches(app))
const availableTerms = () => S.terms.length ? S.terms : [{ id: 'demo-fall-2026', name: '2026 秋季学期' }]
const activeTerm = () => availableTerms().find((term) => (term.status || 'active') === 'active') || availableTerms()[0]
const termDisplayName = (term = activeTerm()) => term?.name || [term?.year, seasonLabel(term?.season)].filter(Boolean).join(' ') || '当前学期'
const termSelector = ({ deletedToggle = false } = {}) => {
  if (S.role !== 'admin') return ''
  const terms = availableTerms()
  const options = ['<option value="all">全部学期</option>'].concat(terms.map((term) => `<option value="${term.id}" ${S.termFilter === term.id ? 'selected' : ''}>${term.name || `${term.year} ${seasonLabel(term.season)}`}</option>`)).join('')
  const selector = `<label class="field-label term-select">学期<select class="field-input" id="term-filter">${options}</select></label>`
  return deletedToggle ? `<div class="catalog-term-controls">${selector}<label class="deleted-course-toggle"><input type="checkbox" id="show-deleted-courses" ${catalogFilters().showDeleted ? 'checked' : ''}>显示已删除课程</label></div>` : selector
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
const head = (eyebrow, title, subtitle, action = '') => `<div class="page-header"><div><span class="eyebrow">${sectionLabel(eyebrow)}</span><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`
const stat = (icon, label, value, note, color) => `<div class="stat-card"><div class="stat-icon ${color}">${icon}</div><div><span>${label}</span><strong>${value}</strong><small>${note}</small></div></div>`

function shell() {
  if (S.loading) return loadingScreen()
  if (isProductionConnected && !S.user) return authScreen()

  return `<div class="app-shell">
    <aside class="sidebar">
      <div class="sidebar-head">${brand()}</div>
      <nav>${visiblePortalNavigation(nav[S.role],featureContext()).map((item) => `<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span>${item[0] === 'messages' ? navMessageBadge() : ''}</button>`).join('')}</nav>
      <div class="sidebar-foot"><button data-toast="设置会在后续开放">⚙ 设置</button><button data-sign-out>↪ ${isProductionConnected ? '退出登录' : '退出演示'}</button></div>
    </aside>
    <main>
      <header class="topbar">
        <button class="icon-button menu-button" data-menu>☰</button>
        <div class="top-title"><span>${labels[S.role]}</span><small>${escapeHtml(termDisplayName())}</small></div>
        <div class="top-actions">
          ${S.roles.length > 1 ? `<label class="portal-role-switch">切换身份<select class="field-input" id="portal-role">${S.roles.map((role) => `<option value="${role}" ${role === S.role ? 'selected' : ''}>${labels[role]}</option>`).join('')}</select></label>` : ''}
          ${S.role === 'admin' ? `<div class="avatar">${escapeHtml(initials(activeParentName()))}</div>` : `<button class="avatar avatar-button" data-page="${S.role === 'parent' ? 'parent-profile' : 'teacher-profile'}" title="${S.role === 'parent' ? '我的资料' : '老师资料'}" aria-label="${S.role === 'parent' ? '我的资料' : '老师资料'}">${S.parentAvatarUrl || ownParentProfile()?.avatar_data_url ? `<img src="${escapeHtml(S.parentAvatarUrl || ownParentProfile().avatar_data_url)}" alt="我的头像">` : escapeHtml(initials(activeParentName()))}</button>`}
        </div>
      </header>
      <div class="page-wrap">${page()}</div>
    </main>
    <nav class="bottom-nav">${visiblePortalNavigation(nav[S.role],featureContext()).map((item) => `<button data-page="${item[0]}" class="${S.page === item[0] ? 'active' : ''}"><b>${item[1]}</b><span>${item[2]}</span></button>`).join('')}</nav>
  </div>`
}

function loadingScreen() {
  return `<div class="auth-shell"><div class="auth-card"><div>${brand()}</div><h1>正在连接学校系统…</h1><p>正在读取登录状态和申请数据。</p></div></div>`
}

function authScreen() {
  const registrationOpen=S.registrationSettings.open===true
  const qaSignupPreview=isSignupPreviewEnvironment()
  if(!registrationOpen)S.authMode='login'
  const isSignup = S.authMode === 'signup' && registrationOpen
  const emailConfirmNotice = isSignup
    ? `<div class="auth-notice" role="note"><strong>验证邮箱后设置密码</strong><span>填写姓名、电话和邮箱后，我们会发送验证链接。请从邮件进入，设置密码并再次确认，两次一致后完成注册。没有收到邮件时，请检查垃圾邮件文件夹。使用 Google 注册无需设置密码。</span></div>`
    : ''
  return `<div class="auth-shell">
    <div class="auth-card">
      ${brand()}
      <span class="eyebrow">${sectionLabel("PARENT PORTAL")}</span>
      <h1>${isSignup ? '账号注册' : '账号登录'}</h1>
      <p>${isSignup ? '先验证邮箱，再设置登录密码。' : '登录后可以查看申请和付款状态。'}</p>
      ${!registrationOpen ? `<div class="auth-notice" role="status"><strong>${S.registrationError || (S.registrationSettings.open===null?'正在读取注册状态…':registrationClosedMessage)}</strong><span>已有账号可继续登录；有效的学校注册、教师和共享家长邀请仍可使用。</span></div>` : ''}
      ${emailConfirmNotice}
      ${isSignup && qaSignupPreview ? '<div class="auth-notice" role="status"><strong>QA 注册表单预览</strong><span>测试环境尚未配置注册验证邮件，目前可以查看表单，暂不能发送邮件或完成新账号注册。管理员开关控制注册入口是否显示。</span></div>' : ''}
      ${S.confirmationEmail ? `<div class="auth-notice" role="status"><strong>请检查邮箱</strong><span>验证邮件已发送至 ${escapeHtml(S.confirmationEmail)}。请点击邮件中的链接设置密码，两次密码一致后完成注册；也请检查垃圾邮件文件夹。</span></div>` : ''}
      <form id="auth-form" class="auth-form">
        ${isSignup ? '<div class="form-grid"><label>家长的名<input id="auth-first-name" required autocomplete="given-name" placeholder="名字"></label><label>家长的姓<input id="auth-last-name" required autocomplete="family-name" placeholder="姓氏"></label></div><label>电话（必填）<input id="auth-phone" type="tel" required autocomplete="tel" maxlength="60" placeholder="联系电话"></label>' : ''}
        <label>邮箱<input id="auth-email" required type="email" autocomplete="email" placeholder="you@example.com"></label>
        ${!isSignup ? '<label>密码<input id="auth-password" required type="password" autocomplete="current-password" minlength="6" placeholder="登录密码"></label>' : ''}
        <button class="button primary wide" type="submit" ${isSignup && qaSignupPreview?'disabled':''}>${isSignup ? qaSignupPreview?'验证邮件待配置':'发送邮箱验证链接' : '登录'}</button>
      </form>
      <div class="auth-divider"><span>或</span></div>
      <button class="button secondary wide google-auth" data-google-auth type="button" ${config.environment==='qa'?'disabled':''}><b>G</b>${config.environment==='qa'?'QA 暂未开放 Google 登录':isSignup ? '用 Google 注册' : '用 Google 登录'}</button>
      ${registrationOpen ? `<button class="text-button auth-toggle" data-auth-mode="${isSignup ? 'login' : 'signup'}">${isSignup ? '已有账号？去登录' : '还没有账号？创建家长账号'}</button>` : ''}
      ${!isSignup ? '<a class="text-button auth-toggle" href="/forgot-password">忘记密码？</a>' : ''}
      <p class="tiny">${isProductionConnected ? '如果没有收到确认邮件，请检查垃圾邮件文件夹，或稍后重新注册/联系学校。' : '本地演示 会创建临时家长账号，方便你完整测试注册到申请流程。'}</p>
    </div>
  </div>`
}

function page() {
  if (S.role === 'parent' && S.user && parentProfileNeedsCompletion(ownParentProfile())) return parentProfilePage()
  return ({
    home,
    children: childrenPage,
    'parent-profile': parentProfilePage,
    'my-applications': parentApplicationsPage,
    courses: coursesPage,
    camp: () => coursesPage(true),
    messages: messagesPage,
    gallery: galleryPage,
    billing: billingPage,
    teacher: teacherPage,
    'teacher-profile': teacherProfilePage,
    teachers: teachersPage,
    'school-invitations': schoolParentInvitationsPage,
    terms: termsPage,
    roster: rosterPage,
    admin: adminPage,
    applications: applicationsPage,
    transport: transportPage,
    enrollments: enrollmentsPage,
    backup: backupPage
  }[S.page] || home)()
}

function requireParentProfileForAction() {
  if (S.role === 'parent' && S.user && parentProfileNeedsCompletion(ownParentProfile())) {
    S.page = 'parent-profile'; render(); toast('请先保存完整的家长资料，再进行此操作'); return false
  }
  return true
}

function parentApplications() {
  return S.applications.filter((app) => !app.supersededAt && (!app.termId || app.termId===activeTerm()?.id) && (S.students.some(student => student.id === app.studentId) || app.parentId === S.user?.id || app.parentEmail === activeParentEmail()))
}

function mapRemoteCourse(course) {
  const term = course.terms ? `${course.terms.year} ${course.terms.season}` : '当前学期'
  const time = [course.weekday, course.starts_at?.slice(0, 5), course.ends_at?.slice(0, 5)].filter(Boolean).join(' ')
  return {
    id: course.id,
    termId: course.term_id,
    teacherId: course.teacher_id,
    eligibleGrades: course.eligible_grades || [],
    deletedAt: course.deleted_at || null,
    title: course.title,
    en: course.category,
    cat: course.category,
    teacher: S.teachers.find((teacher) => teacher.id === course.teacher_id)?.full_name || course.teacher_name || 'TBD',
    weekday: course.weekday || '',
    startsAt: course.starts_at?.slice(0, 5) || '',
    endsAt: course.ends_at?.slice(0, 5) || '',
    location: course.location || '',
    status: courseStatus(course),
    capacity: course.capacity ?? 12,
    allowTrial: course.allow_trial===true,
    time: time || '时间待定',
    term,
    billingMonths: Number(course.terms?.billing_months || course.billing_months || 4.5),
    price: (course.tuition_cents || 0) / 100,
    semesterTuition: coursePricing(course).semester,
    monthlyTuition: coursePricing(course).monthly,
    firstMonthTuition:course.first_month_tuition_cents==null?null:course.first_month_tuition_cents/100,
    lastMonthTuition:course.last_month_tuition_cents==null?null:course.last_month_tuition_cents/100,
    color: courseVisual({ cat: course.category }).color,
    icon: courseVisual({ cat: course.category }).icon,
    desc: course.description || '课程介绍即将更新。',
    ...Object.fromEntries(courseFeeTypes.flatMap(({key})=>[[key+'Fee',(course[key+'_fee_cents'] || 0)/100],[key+'FeeRequired',course[key+'_fee_required']===true]]))
  }
}

function mapRemoteApplication(app) {
  const choices = app.application_course_choices || []
  const student = app.students || {}
  const parent = app.parent || {}
  return {
    id: app.id,
    parent: parent.full_name || parent.email || activeParentName(),
    parentId: app.parent_id,
    parentEmail: parent.email || '',
    studentId: app.student_id,
    termId: app.term_id,
    student: student.full_name || 'Student',
    grade: normalizeGradeLabel(student.grade),
    courseIds: choices.length ? choices.map((choice) => choice.course_id) : [],
    status: app.status,
    isTrial: app.is_trial===true,
    trialConfirmedAt: app.trial_confirmed_at || null,
    updatedAt: app.updated_at,
    decidedAt: app.decided_at || null,
    droppedAt: app.dropped_at || null,
    includeBookFee: choices[0]?.include_book_fee !== false,
    includeMaterialFee: choices[0]?.include_material_fee===true,includeClothingFee: choices[0]?.include_clothing_fee===true,
    supersededAt: app.superseded_at || null,
    replacesApplicationId: app.replaces_application_id || null,
    notes: app.parent_notes || app.admin_notes || '申请已提交，等待学校审核。',
    adminNotes: app.admin_notes || '',
    paymentPreference: applicationPaymentPreference({ notes: app.parent_notes || app.admin_notes || '' }),
    paymentPlan: app.payment_plan || '',
    paymentOpen: ['payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status),
    createdAt: new Date(app.created_at || app.submitted_at).toLocaleDateString()
  }
}

function mapRemoteInvoice(invoice) {
  if(invoice.version_document) return invoice.version_document
  return {
    id: invoice.id,
    number: invoice.invoice_number || '',
    issuedOn: invoice.issued_on || invoice.created_at?.slice(0,10) || '',
    revision: invoice.revision || 1,
    paymentVersionId: invoice.payment_version_id || null,
    currentVersionId: invoice.current_version_id || null,
    emailDraftCreatedAt: invoice.email_draft_created_at || null,
    lastDraftRevision: invoice.last_draft_revision || null,
    termId: invoice.term_id,
    snapshot: invoice.billing_snapshot || {},
    billingNotes: invoice.billing_notes || '',
    parentEmail: invoice.parent?.email || '',
    parentPhone: invoice.parent?.phone || '',
    studentGrade: invoice.students?.grade || '',
    applicationId: invoice.application_id,
    applicationIds: [...new Set([invoice.application_id,...(invoice.invoice_items || []).map(item=>item.application_id)].filter(Boolean))],
    transportRequestIds: [...new Set([invoice.transport_request_id,...(invoice.invoice_items || []).map(item=>item.transport_request_id)].filter(Boolean))],
    enrollmentId: invoice.enrollment_id,
    parentId: invoice.parent_id,
    studentId: invoice.student_id,
    credit: (invoice.credit_cents || 0) / 100,
    checkoutSession: invoice.stripe_checkout_session_id || '',
    parent: invoice.parent?.full_name || activeParentName(),
    student: invoice.students?.full_name || 'Student',
    item: invoice.label,
    items: (invoice.invoice_items || []).map((item) => ({
      id: item.id,
      description: item.description,
      amount: (item.amount_cents || 0) / 100,
      billingPeriod: item.billing_period || '',
      applicationId: item.application_id || '',
      transportRequestId: item.transport_request_id || '',
      source: item.source_snapshot || {}
    })),
    method: invoice.payment_provider || payLabel(),
    total: (invoice.total_cents || 0) / 100,
    paid: (invoice.paid_cents || 0) / 100,
    status: invoice.status,
    due: invoice.due_on || '',
    invoiceType: invoice.invoice_type || '',
    periodKey: invoice.period_key || ''
  }
}

function mapRemoteEnrollment(enrollment) {
  const student = enrollment.students || {}
  const course = enrollment.courses || {}
  return {
    id: enrollment.id,
    applicationId: enrollment.application_id,
    studentId: enrollment.student_id,
    status: enrollment.status,
    droppedAt: enrollment.dropped_at || null,
    student: student.full_name || 'Student',
    grade: normalizeGradeLabel(student.grade),
    school: student.elementary_school || '',
    allergies: student.allergies || '无',
    courseId: enrollment.course_id,
    termId: enrollment.term_id,
    courseTitle: course.title || '',
    teacherId: course.teacher_id || '',
    teacherName: S.teachers.find((teacher) => teacher.id === course.teacher_id)?.full_name || course.teacher_name || '',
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
    destinationId: request.destination_id || '',
    termId: request.term_id || '',
    supersededAt: request.superseded_at || null,
    replacesRequestId: request.replaces_request_id || null,
    updatedAt: request.updated_at,
    semesterFee: request.semester_fee_cents == null ? null : request.semester_fee_cents / 100,
    monthlyFee: request.monthly_fee_cents == null ? null : request.monthly_fee_cents / 100,
    seatRequirement: request.seat_requirement || '',
    serviceType: request.service_type || '',
    scheduleNote: request.schedule_note || '',
    status: request.status || 'pending',
    waitlistedAt: request.waitlisted_at || null,
    waitlistPosition: request.waitlist_position ?? null,
    paymentState: request.payment_state || null,
    cancelledAt: request.cancelled_at || null,
    cancelledAfterPayment: request.cancelled_after_payment ?? null,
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
    parent: parent.full_name || parent.email || sender.full_name || sender.email || 'Parent',
    senderId: message.sender_id,
    senderName: sender.full_name || sender.email || 'Office',
    senderRole: message.sender_role,
    body: message.body,
    createdAt: message.created_at,
    timeLabel: new Date(message.created_at).toLocaleString()
  }
}

function remotePortalMessageTuple(message) {
  return [
    adminMessageThreadId(message.parentId),
    message.senderName,
    message.timeLabel,
    message.body,
    1,
    message.senderRole,
    message.senderId,
    message.createdAt
  ]
}

function mapRemoteCourseMessage(message) {
  const sender = message.sender || {}
  return [
    `course:${message.course_id}`,
    sender.full_name || sender.email || '学校',
    new Date(message.created_at).toLocaleString(),
    message.body,
    1,
    message.sender_role,
    message.sender_id,
    message.created_at
  ]
}

async function refreshRemoteData() {
  if (!isProductionConnected || !S.user) return
  S.qaRegistrationReady=await registrationEmailReady()
  try {S.registrationSettings.open=await registrationIsOpen();S.registrationError=''}
  catch(error){S.registrationSettings.open=null;S.registrationError=error.message}
  applyPortalIdentity(await getPortalAccess(), true)
  const data = await loadPortalData({ role: S.role, userId: S.user.id })
  S.teachers = data.teachers || []
  if (data.courses.length) courses = data.courses.map(mapRemoteCourse)
  S.terms = data.terms || []
  S.profiles = data.profiles || []
  S.parentAvatarUrl = await parentAvatarUrl(ownParentProfile()?.avatar_path)
  const invitationResult = await (await getSupabase()).rpc('my_parent_invitation_records')
  S.parentInvitations = invitationResult.data || []
  S.parentInvitationError = invitationResult.error ? '邀请记录暂时无法读取，请刷新后重试。' : ''
  const sharingResult = await (await getSupabase()).rpc('my_parent_sharing_accounts')
  S.parentSharingAccounts = sharingResult.data || []
  S.parentSharingError = sharingResult.error ? '共享家长记录暂时无法读取，本次保存不会更改共享设置。' : ''
  if (sharingResult.error) S.parentInvitationError = '共享家长记录暂时无法读取，请刷新后重试。'
  S.students = data.students.map((student) => ({
    id: student.id,
    studentNumber: student.student_number || '',
    parentId: student.parent_id,
    name: student.full_name,
    grade: normalizeGradeLabel(student.grade),
    gradeSchoolYear: student.grade_school_year,
    deletedAt: student.deleted_at || '',
    school: student.elementary_school,
    birthdate: safeBirthdate(student.birthdate),
    allergies: student.allergies || '',
    emergencyContact: student.emergency_contact_name || '',
    emergencyRelationship: student.emergency_contact_relationship || '',
    emergencyPhone: student.emergency_contact_phone || '',
    emergencyContacts: student.emergency_contacts || [],
    pediatrician: student.pediatrician_name || '',
    pediatricianPhone: student.pediatrician_phone || '',
    notes: student.notes || '',
    adminNotes: S.role === 'admin' ? student.adminNotes || '' : ''
  }))
  S.courseApplicationCounts=data.courseApplicationCounts || {}
  S.courseApplicationCountsError=data.courseApplicationCountsError || ''
  S.studentPermissions = data.studentPermissions || {}
  S.studentReviews = data.studentReviews || {}
  S.studentComanagers = data.studentComanagers || {}
  S.studentComanagerError = data.studentComanagerError || ''
  S.adminReviewOverview = data.adminReviewOverview || {reviews:[],latest_updates:[]}
  S.adminReviewError = data.adminReviewError || ''
  S.schoolParentInvitations = data.schoolParentInvitations || []
  S.schoolParentInvitationError = data.schoolParentInvitationError || ''
  S.studentStampCache = {}
  S.applications = data.applications.map(mapRemoteApplication)
  S.requestHistoryRecords=[]
  S.requestHistoryEpoch+=1
  S.requestHistoryBusy=false
  S.requestHistoryLoaded=false
  S.requestHistoryMore=false
  S.requestHistoryError=''
  S.invoices = data.invoices.map(mapRemoteInvoice)
  S.invoiceVersions = data.invoiceVersions || []
  S.payments = (data.payments || []).map(mapRemotePayment)
  S.enrollments = (data.enrollments || []).map(mapRemoteEnrollment)
  S.homework = (data.homework || []).map(item => ({
    id:item.id,courseId:item.course_id,title:item.title || '本周作业',due:item.due_on || '',
    weekKey:item.week_key,publishedAt:item.published_at,summary:item.homework || '',
    files:(item.teacher_homework_files || []).filter(file => file.status === 'current').map(file => ({id:file.id,name:file.file_name,mimeType:file.mime_type,size:file.size_bytes}))
  }))
  S.homeworkError = data.homeworkError || ''
  S.transportRequests = (data.transportRequests || []).map(mapRemoteTransportRequest)
  S.transportDestinations = data.transportDestinations || []
  S.destinationError = data.destinationError || ''
  S.portalMessages = (data.portalMessages || []).map(mapRemotePortalMessage)
  S.messageError=data.messageError || ''
  S.credits = data.credits || []
  S.creditError = data.creditError || ''
  S.messages = [
    ...S.portalMessages.map(remotePortalMessageTuple),
    ...(data.courseMessages || []).map(mapRemoteCourseMessage)
  ]
}

function emergencyContactRows(editorId, contacts, readonly = false) {
  const family=editorId==='parent-emergency'
  const defaults=newChildEmergencyContacts(ownParentProfile() || {})
  return contacts.map((contact,index)=>{
    const stored=defaults.some(value=>sameEmergencyContact(value,contact))
    const fields=[['name','姓名',200],['phone','电话',60],['relationship','关系',100]].map(([key,label,max])=>
      '<label role="cell"><span class="contact-field-label">'+label+'</span><input class="field-input" data-contact-field="'+key+'" id="'+editorId+'-'+key+'-'+index+'" aria-label="第 '+(index+1)+' 位紧急联系人'+label+'" type="'+(key==='phone'?'tel':'text')+'" required maxlength="'+max+'" value="'+escapeHtml(contact[key] || '')+'" '+(readonly?'disabled':'')+'></label>').join('')
    const remove=!readonly&&(family||contacts.length>1)?'<button class="button secondary compact-action" type="button" data-contact-remove="'+index+'" aria-label="移除第 '+(index+1)+' 位紧急联系人">'+(family?'删除':'移除')+'</button>':''
    const save=!readonly&&editorId==='student-emergency'?'<label class="contact-save-profile" '+(stored?'hidden':'')+'><input type="checkbox" data-save-profile-contact '+(contact.saveToProfile&&!stored?'checked':'')+'>同时保存到我的资料</label>':''
    return '<div class="contact-row" role="row" '+(Number.isInteger(contact.familyContactIndex)?'data-family-contact-index="'+contact.familyContactIndex+'"':'')+'>'+fields+'<div class="contact-row-action" role="cell">'+remove+save+'</div></div>'
  }).join('')
}
const emergencyContactsText = contacts => contacts.map(contact => [contact.name,contact.relationship,contact.phone].filter(Boolean).map(escapeHtml).join(' · ')).join('<br>') || '未填写'
const emergencyContactSummary = student => emergencyContactsText(studentEmergencyContacts(student))

function emergencyContactEditor(id, values, readonly = false) {
  const optional=id==='parent-emergency'
  const contacts=Array.isArray(values)&&values.length?values:optional?[]:[emptyEmergencyContact()]
  return '<div id="'+id+'" class="emergency-contact-editor" data-contact-editor data-readonly="'+readonly+'"><div role="table" aria-label="紧急联系人表格"><div class="contact-table-head" role="row"><span role="columnheader">姓名</span><span role="columnheader">电话</span><span role="columnheader">关系</span><span role="columnheader">操作</span></div><div class="contact-rows" role="rowgroup">'+emergencyContactRows(id,contacts,readonly)+'</div></div>'+(readonly?'':'<button class="button secondary" type="button" data-contact-add '+(contacts.length>=3||(contacts.length>0&&!emergencyContactsComplete(contacts))?'hidden':'')+'>＋ 添加紧急联系人</button>')+'<p class="muted tiny">'+(optional?'选填，最多 3 位；添加时姓名、电话、关系均必填。删除后请保存，不影响已保存的学生档案。':'至少 1 位，最多 3 位；每位的姓名、电话、关系均必填。')+'</p></div>'
}

function rawEmergencyContacts(editor) {
  return Array.from(editor.querySelectorAll('.contact-row')).map(row=>({...Object.fromEntries(['name','phone','relationship'].map(key=>[key,row.querySelector('[data-contact-field="'+key+'"]').value])),saveToProfile:row.querySelector('[data-save-profile-contact]')?.checked===true,...(row.hasAttribute('data-family-contact-index')?{familyContactIndex:Number(row.dataset.familyContactIndex)}:{})}))
}

function bindEmergencyContactEditors() {
  $$('[data-contact-editor]').forEach(editor=>{
    if(editor.dataset.bound||editor.dataset.readonly==='true')return
    editor.dataset.bound='true'
    const update=()=>{
      const values=rawEmergencyContacts(editor)
      editor.querySelector('[data-contact-add]').hidden=values.length>=3||(values.length>0&&!emergencyContactsComplete(values))
      if(editor.id==='student-emergency'){
        const family=newChildEmergencyContacts(ownParentProfile() || {})
        editor.querySelectorAll('.contact-row').forEach((row,index)=>{
          const contact=values[index]
          if(row.hasAttribute('data-family-contact-index')&&!sameEmergencyContact(contact,family[Number(row.dataset.familyContactIndex)]))delete row.dataset.familyContactIndex
          const checkbox=row.querySelector('[data-save-profile-contact]')
          const stored=family.some(value=>sameEmergencyContact(value,contact))
          if(checkbox){checkbox.closest('label').hidden=stored;if(stored)checkbox.checked=false}
        })
      }
    }
    editor.addEventListener('input',()=>{const form=editor.closest('form');if(form)form.dataset.dirty='true';update();editor.dispatchEvent(new Event('contacts-changed'))})
    editor.addEventListener('click',event=>{
      const add=event.target.closest('[data-contact-add]'),remove=event.target.closest('[data-contact-remove]')
      const values=rawEmergencyContacts(editor)
      if(add&&values.length<3&&(!values.length||emergencyContactsComplete(values)))values.push(emptyEmergencyContact())
      else if(remove&&(values.length>1||editor.id==='parent-emergency'))values.splice(Number(remove.dataset.contactRemove),1)
      else return
      const form=editor.closest('form');if(form)form.dataset.dirty='true'
      editor.querySelector('.contact-rows').innerHTML=emergencyContactRows(editor.id,values)
      update();editor.dispatchEvent(new Event('contacts-changed'))
      if(add)editor.querySelectorAll('[data-contact-field="name"]')[values.length-1]?.focus()
    })
  })
}

function bindStudentFamilyContacts() {
  const picker = $('#student-family-contacts')
  const editor = $('#student-emergency')
  if (!picker || !editor || picker.dataset.bound) return
  picker.dataset.bound = 'true'
  const family = newChildEmergencyContacts(ownParentProfile() || {})
  const sync = () => {
    const selected = new Set(rawEmergencyContacts(editor).map(contact => contact.familyContactIndex))
    picker.querySelectorAll('[data-family-contact]').forEach(input => { input.checked = selected.has(Number(input.dataset.familyContact)) })
  }
  editor.addEventListener('contacts-changed',sync)
  picker.addEventListener('change',event => {
    const input = event.target.closest('[data-family-contact]')
    if (!input) return
    const index = Number(input.dataset.familyContact)
    let values = rawEmergencyContacts(editor)
    if (input.checked) {
      values = values.filter(contact => contact.familyContactIndex !== undefined || ['name','phone','relationship'].some(key => contact[key].trim()))
      if (values.length >= 3) { input.checked = false; toast('最多选择或填写三位紧急联系人'); return }
      values.push({...family[index],familyContactIndex:index})
    } else values = values.filter(contact => contact.familyContactIndex !== index)
    if (!values.length) values.push(emptyEmergencyContact())
    editor.querySelector('.contact-rows').innerHTML = emergencyContactRows(editor.id,values)
    editor.querySelector('[data-contact-add]').hidden = values.length >= 3 || !emergencyContactsComplete(values)
    editor.closest('form').dataset.dirty = 'true'
    sync()
  })
}

function parentProfilePage() {
  if (S.role !== 'parent') return '<section class="card"><p class="muted">请切换至家长端查看家长资料。</p></section>'
  if (!S.user) return '<section class="card"><p class="muted">请先登录后修改家长资料。</p></section>'
  const profile = ownParentProfile() || {}
  const needsCompletion = parentProfileNeedsCompletion(profile)
  const firstVisit=parentProfileVisitPending(profile)
  const missing = parentProfileMissingFields(profile)
  const email = S.user.email || profile.email || ''
  return `${head('MY PROFILE', '我的资料', needsCompletion ? '请先完善以下基本资料。' : '修改家长资料；老师档案和已有孩子资料会保留。')}
    ${firstVisit ? `<section class="profile-required-alert profile-first-visit-alert" role="alert"><span class="profile-alert-icon" aria-hidden="true">!</span><div><h2>还差一步：请确认浏览，才能继续使用</h2><p>填好并保存姓名、电话后，还需点击页面下方的金色按钮<strong>“点击此处继续使用”</strong>，才能进入学生、课程、申请等页面。紧急联系人、共享家长和头像可以稍后完善。</p><button class="button secondary compact-action" type="button" id="find-profile-continue">前往继续使用按钮 ↓</button></div></section>` : ''}
    ${needsCompletion ? `<section class="profile-required-alert" role="alert"><span class="profile-alert-icon" aria-hidden="true">!</span><div><h2>请完善信息并保存后继续</h2><p>必填资料：姓名、电话、邮箱。当前待完善：<strong>${missing.join('、')}</strong>。</p><button class="button primary compact-action" type="button" id="complete-parent-profile">去完善资料</button></div></section>` : ''}
    <section class="card parent-profile-card"><form class="auth-form" id="parent-profile-form">
      <div class="parent-avatar-editor"><div class="parent-avatar-preview" id="parent-avatar-preview"></div><div><label class="button secondary" for="parent-avatar-file">选择头像</label><input id="parent-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden><button class="button secondary" type="button" id="parent-avatar-remove">移除头像</button><p class="muted">支持 JPG、PNG、WebP，图片不超过 10 MB。</p></div></div>
      <label>家长姓名（必填）<input class="field-input" id="parent-profile-name" required maxlength="200" autocomplete="name" value="${escapeHtml(profile.full_name || S.user.user_metadata?.full_name || '')}"></label>
      <label>电话（必填）<input class="field-input" id="parent-profile-phone" type="tel" required maxlength="60" autocomplete="tel" value="${escapeHtml(profile.phone || '')}"></label>
      <label>登录邮箱<input class="field-input" id="parent-profile-email" value="${escapeHtml(email)}" readonly></label>
      <p class="muted">登录邮箱暂不支持自行修改，如需更换请联系管理员。</p>
      <div class="admin-actions"><button class="button secondary" type="reset">撤销修改</button><button class="button primary" id="parent-profile-submit" type="submit">${needsCompletion ? '保存基本资料' : '保存资料'}</button></div>
    </form></section>
    <section class="card parent-profile-card"><h2>邀请家长</h2><p class="muted">填写邮箱并选择权限即可邀请，也可以暂不分享孩子。以后新增或编辑孩子时再勾选共享，沿用该家长的统一权限。</p>
    ${needsCompletion ? '<p class="muted">请先保存完整的本人资料，再发送邀请。</p>' : `<form class="auth-form" id="parent-invitation-form"><label>对方邮箱<input class="field-input" id="parent-invitation-email" type="email" required maxlength="254" autocomplete="off"></label><label>统一权限<select class="field-input" id="parent-invitation-permission">${permissionOptions('view')}</select></label><p class="muted">仅查看：不能修改或缴费；查看并缴费：可付款；共同管理：可编辑资料和课程申请，仍需学校审核。</p><fieldset class="sharing-options"><legend>共享孩子（选填，可稍后设置）</legend>${activeChildren().filter(student => student.parentId === S.user.id).map(student => `<label><input type="checkbox" name="invite-student" value="${escapeHtml(student.id)}">${escapeHtml(student.name)}</label>`).join('') || '<p class="muted">暂无自己建立的孩子，可先发送邀请，以后添加孩子时再勾选共享。</p>'}</fieldset><button class="button secondary" type="submit" >发送家长邀请</button></form>`}
    ${S.parentInvitationError ? `<p role="alert">${escapeHtml(errorLabel(S.parentInvitationError))}</p>` : ''}
    ${parentInvitationHistory(email)}
    ${S.parentSharingAccounts.length ? `<h3>共享家长</h3><ul>${S.parentSharingAccounts.map(account => {
      const ids = [...(account.student_ids || []), ...(account.received_student_ids || [])]
      const children = S.students.filter(child => ids.includes(child.id)).map(child => escapeHtml(child.name)).join('、')
      return `<li class="sharing-record">${escapeHtml(account.email)}<br><span class="muted">${account.accepted ? '已接受' : '待接受邀请'} · 共享孩子：${children || '暂无共享孩子'}</span><form class="auth-form parent-permission-form" data-email="${escapeHtml(account.email)}"><label>我授予该家长的权限<select class="field-input" name="permission">${permissionOptions(account.permission || 'view')}</select></label><p class="muted">适用于分享给该家长的全部孩子；保存后立即生效，无需对方确认。</p><div class="admin-actions"><button class="button secondary compact-action" type="submit">保存权限</button><button class="button danger compact-action" type="button" data-parent-remove="${escapeHtml(account.email)}">移除共享家长</button></div></form>${account.received_student_ids?.length ? `<p class="muted">对方授予我的权限：${parentPermissionLabel(account.received_permission)}</p>` : ''}</li>`
    }).join('')}</ul>` : ''}</section>
    <section class="card parent-profile-card"><h2>紧急联系人</h2><p class="muted">家庭默认联系人选填，最多三位。可以随时添加或删除；学生档案仍须至少一位联系人，保存的学生资料不会随家庭默认变动。</p><form class="auth-form" id="parent-emergency-form">${emergencyContactEditor('parent-emergency',profile.emergency_contacts || [])}<button class="button primary" type="submit">保存紧急联系人</button></form></section>${firstVisit ? `<section class="card parent-profile-card profile-continue-card" id="profile-continue-section"><h2>浏览完成后，请点击这里继续</h2><p>${needsCompletion?'请先补全并保存姓名、电话和邮箱，再点击下方按钮。':'基本资料已完整。请点击下方金色按钮，完成首次浏览确认后即可使用其他页面。'}</p><button class="button profile-continue-button" type="button" id="parent-profile-reviewed" ${needsCompletion?'disabled':''}>点击此处继续使用 →</button></section>` : ''}`
}

function parentInvitationHistory(email) {
  const ownEmail = email.toLowerCase()
  const records = (S.parentInvitations || []).filter(item => isProductionConnected || item.sender_email === ownEmail || item.recipient_email === ownEmail)
  if (!records.length) return '<p class="muted">暂无邀请记录。</p>'
  return `<ul>${records.map(item => {
    const sent = item.direction ? item.direction === 'sent' : item.sender_email === ownEmail
    const students = (item.students || []).map(child => escapeHtml(child.name)).join('、')
    return `<li class="sharing-record">${sent ? '已邀请' : '邀请来自'}：${escapeHtml(item.email || (sent ? item.recipient_email : item.sender_email))}<br><span class="muted">${item.accepted_at ? '已接受' : '待接受'} · ${parentPermissionLabel(item.permission)}${students ? ` · 邀请共享：${students}` : ' · 暂未共享孩子'}</span>${!sent && !item.accepted_at ? `<button class="button secondary compact-action" data-parent-invite-accept="${escapeHtml(item.id)}" ${parentProfileNeedsCompletion(ownParentProfile()) ? 'disabled' : ''}>接受共享邀请</button>` : ''}</li>`
  }).join('')}</ul>`
}

function updateParentAvatarPreview() {
  const container = $('#parent-avatar-preview')
  if (!container) return
  const source = S.parentAvatarDraft?.remove ? '' : S.parentAvatarDraft?.previewUrl || S.parentAvatarUrl || ownParentProfile()?.avatar_data_url || ''
  container.innerHTML = source ? `<img src="${escapeHtml(source)}" alt="头像预览">` : `<span>${escapeHtml(initials(activeParentName()))}</span>`
}

function resetParentAvatarDraft() {
  S.parentAvatarSequence++
  if (S.parentAvatarDraft?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(S.parentAvatarDraft.previewUrl)
  S.parentAvatarDraft = null
  S.parentAvatarBusy = false
  const submit = $('#parent-profile-submit')
  if (submit && !S.parentProfileSaving) submit.disabled = false
}

function home() {
  const {current:apps,waiting,paymentOpen}=parentRequestSummary()
  const children = new Set(apps.map((app) => app.studentId || app.student).filter(Boolean)).size
  return `${head('PARENT PORTAL', '申请与付款状态', '每个孩子、每个课程申请都有独立状态和付款入口。')}
    <div class="home-overview ${parentPageEnabled('messages')?'':'single-panel'}"><section class="welcome-card">
      <div><span class="pill light">✦ 下午好，${escapeHtml(activeParentName())}</span><h1>${apps.length ? `${apps.length} 个当前申请` : '还没有申请'}</h1><p>${apps.length ? `${children || 1} 个孩子 · ${waiting.length} 个等待学校处理 · ${paymentOpen.length} 个付款待处理` : '请先添加孩子档案，再为孩子添加课程或校车申请。'}</p><button class="button cream" data-page="children">管理孩子 ›</button></div>
      <div class="tree-art"><span>审</span><i></i><i></i><i></i></div>
    </section>${homeNotifications()}</div>
    ${billingReminderCard()}
    <div class="stat-grid parent-stats">
      ${stat('孩', '孩子数量', String(activeChildren().length), '按孩子分组查看申请', 'green')}
      ${stat('审', '等待学校处理', String(waiting.length), parentPageEnabled('camp')?'课程与营队 审核中 / 校车待审批':'课程审核中 / 校车待审批', 'gold')}
      ${stat('$', '需要付款', String(paymentOpen.length), '以公开的付款账单为准', paymentOpen.length ? 'rust' : 'green')}
    </div>
    <section class="parent-todo-grid">
      ${parentTodoCard('当前申请', apps, '查看申请', '还没有申请')}
      ${parentTodoCard('付款', paymentOpen, '完成付款', '没有代付款项')}
    </section>
    `
}

function homeNotifications() {
  if(!parentPageEnabled('messages'))return ''
  const messages=S.messages.map(message=>{const copy=[...message];copy[5]=inferLocalMessageRole(message);return copy})
  const latest=latestSchoolMessages(messages,messageThreads(),S.user?.id)
  return `<section class="card home-notifications" aria-labelledby="home-notifications-title"><div class="section-title"><h2 id="home-notifications-title">最新通知</h2><button class="text-button" data-page="messages">查看全部 ›</button></div>${S.messageError ? `<p role="alert">${escapeHtml(errorLabel(S.messageError))}</p>` : latest.length ? `<div class="home-notification-list">${latest.map(({message,thread})=>{
    const sender=message[5]==='teacher' ? teacherSenderDisplayName(S.teachers,{senderId:message[6],senderName:message[1]},S.role) : message[1]
    return `<button class="home-notification" data-home-notice-thread="${escapeHtml(thread.id)}"><strong>${escapeHtml(thread.title)}</strong><small>${escapeHtml(sender || '学校')} · ${escapeHtml(message[7] ? formatStudentStampTime(message[7]) : message[2] || '时间未记录')}</small><p>${escapeHtml(message[3] || '')}</p></button>`
  }).join('')}</div>` : '<div class="home-notifications-empty"><strong>暂无学校通知</strong><p>收到学校或老师的消息后，会显示在这里。</p></div>'}</section>`
}

function parentTodoCard(title, apps, action, emptyText) {
  const first = apps[0]
  const countText = title === '当前申请' ? `${apps.length} 个当前申请` : `${apps.length} 个待处理`
  const buttonTarget = title === '付款' ? 'billing' : 'my-applications'
  return `<article class="todo-card">
    <span class="eyebrow">${title}</span>
    <strong>${apps.length ? countText : emptyText}</strong>
    <p>${first ? `${escapeHtml(first.student)} · ${escapeHtml(first.schoolName || (first.courseIds || []).map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('、'))}` : '所有申请当前都不需要这个动作。'}</p>
    ${first ? `<button class="text-button" data-page="${buttonTarget}">${action} ›</button>` : ''}
  </article>`
}

function parentApplicationsPage() {
  const apps = parentApplications()
  const transports = parentTransportRequests()
  const {current,waiting,paymentOpen}=parentRequestSummary()
  const campEnabled=parentPageEnabled('camp')
  return `${head('APPLICATIONS', '我的申请', campEnabled?'集中查看课程、营队和校车申请的状态。':'集中查看课程和校车申请的状态。', `<div class="admin-actions">${parentPageEnabled('messages')?'<button class="button secondary" data-page="messages">联系学校</button>':''}<button class="button primary" data-page="courses">添加课程申请</button></div>`)}
    <div class="stat-grid parent-stats">
      ${stat('审', '当前申请', String(current.length), campEnabled?'课程 / 营队 / 校车':'课程 / 校车', 'gold')}
      ${stat('◷', '等待学校处理', String(waiting.length), parentPageEnabled('camp')?'课程与营队 审核中 / 校车待审批':'课程审核中 / 校车待审批', 'blue')}
      ${stat('$', '需要付款', String(paymentOpen.length), '以公开的付款账单为准', paymentOpen.length ? 'rust' : 'green')}
    </div>
    <section class="card table-card">
      <div class="section-title"><div><h2>课程申请</h2><p>按孩子查看，每门课程单独审核、单独撤回；左右滑动查看更多申请。</p></div><button class="text-button" data-page="children">从孩子档案添加 ›</button></div>
      ${applicationCards(apps)}
    </section>${parentTransportRequestsPanel(transports)}${parentRequestHistoryPanel()}`
}

function timeline(items) {
  return `<div class="application-flow">${items.map((item, index) => `<div><b>${index + 1}</b><span>${item}</span></div>`).join('')}</div>`
}

function statusCountTimeline(counts) {
  const items = [
    ['已提交', counts.submitted],
    ['已通过', counts.accepted],
    ['待付款', counts.paymentOpen],
    ['已入班', counts.enrolled]
  ]
  return `<div class="application-flow">${items.map((item) => `<div><b>${item[1]}</b><span>${item[0]}</span></div>`).join('')}</div>`
}

function progressTimeline(items) {
  return `<div class="application-flow">${items.map((item, index) => `<div class="progress-step ${item.state}"><b>${item.state === 'done' ? '✓' : index + 1}</b><span>${item.label}<small>${item.note}</small></span></div>`).join('')}</div>`
}

function applicationCards(apps) {
  if (!apps.length) return '<p class="muted">暂无申请记录</p>'
  const groups=new Map()
  for(const app of apps) {
    const key=app.studentId || `name:${app.student || '未命名学生'}`
    if(!groups.has(key)) groups.set(key,{student:S.students.find(student=>student.id===app.studentId),apps:[]})
    groups.get(key).apps.push(app)
  }
  return `<div class="student-application-rows">${[...groups.values()].map((group,index)=>{
    const name=group.student?.name || group.apps[0].student || '未命名学生'
    const grade=group.student?.grade || group.apps[0].grade
    return `<section class="student-application-row" aria-labelledby="student-applications-${index}">
      <header class="student-application-heading"><div><div class="student-application-name"><h3 id="student-applications-${index}">${escapeHtml(name)}</h3>${group.student && !group.student.deletedAt?`<button class="button secondary compact-action" data-student-timetable="${escapeHtml(group.student.id)}">生成课程表</button>`:''}</div><p>${escapeHtml(gradeLabel(grade))} · ${group.apps.length} 项申请</p></div><div class="application-carousel-controls"><button type="button" class="button secondary" data-application-scroll="-1" aria-label="${escapeHtml(name)}的上一项课程申请">‹</button><button type="button" class="button secondary" data-application-scroll="1" aria-label="${escapeHtml(name)}的下一项课程申请">›</button></div></header>
      <div class="application-carousel" tabindex="0" role="region" aria-label="${escapeHtml(name)}的课程申请，可左右滑动查看">${group.apps.map(compactApplicationCard).join('')}</div>
    </section>`
  }).join('')}</div>`
}

function showStudentTimetable(studentId) {
  const student=S.students.find(item=>item.id===studentId),term=activeTerm()
  if(S.role!=='parent' || !student || student.deletedAt || !term)return
  const applications=parentApplications().map(app=>({...app,timetableStatus:app.status==='enrolled'?'enrolled':invoicePaidForApplication(app)?'paid':app.status}))
  const timetable=studentTimetable({applications,courses,studentId,termId:term.id})
  const entryMarkup=entry=>{
    const teacher=teacherDisplayName(teacherForCourse(S.teachers,entry.course),'parent',entry.course.teacher || entry.course.teacher_name || '老师')
    return `<div class="timetable-course timetable-${entry.status}"><strong>${escapeHtml(courseDisplayTitle(entry.course))}</strong><span>${escapeHtml(entry.label)}</span><small>${escapeHtml(teacher)}${entry.course.location?' · '+escapeHtml(entry.course.location):''}</small>${entry.overlap?'<small class="timetable-overlap">时间重叠</small>':''}</div>`
  }
  const rows=timetable.slots.map(slot=>[`<span class="timetable-time">${escapeHtml(slot.label)}</span>`,...slot.cells.map(cell=>cell.map(entryMarkup).join(''))])
  const legend=timetable.statuses.map(status=>`<span class="timetable-legend-item timetable-${status}">${escapeHtml(timetableStates[status])}</span>`).join('')
  const unscheduled=timetable.unscheduled.length?`<section class="timetable-unscheduled"><h3>未排入周一至周五的申请</h3><ul>${timetable.unscheduled.map(entry=>`<li>${escapeHtml(courseDisplayTitle(entry.course))} · ${escapeHtml(entry.label)} · ${escapeHtml(entry.reason)}</li>`).join('')}</ul></section>`:''
  $('#modal')?.remove()
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="modal"><div class="modal invoice-modal student-timetable-modal" role="dialog" aria-modal="true" aria-labelledby="student-timetable-title"><div class="modal-head no-print"><h2 id="student-timetable-title">${escapeHtml(student.name)}的课程表</h2><button class="icon-button" data-close>×</button></div><div class="invoice-paper student-timetable-paper"><h2>${escapeHtml(student.name)} · 周课程表</h2><p>${escapeHtml(termDisplayName(term))} · 周一至周五</p><div class="timetable-legend">${legend}</div>${rows.length?table(rows,['时间',...timetable.days]):'<p class="muted">暂无可以排入周一至周五的课程。</p>'}${timetable.hasOverlaps?'<p class="timetable-overlap">部分课程时间重叠，请联系学校确认安排。</p>':''}${unscheduled}<p class="tiny">按当前学期有效课程申请生成，不含营队；已撤回、已拒绝及已退课程不列入。待审核或候补课程尚未确认名额。</p></div><div class="modal-actions no-print"><button class="button secondary" data-close>关闭</button><button class="button primary" id="student-timetable-print">打印 / 保存 PDF</button></div></div></div>`)
  modalBind();$('#student-timetable-print').onclick=()=>window.print()
}

function compactApplicationCard(app) {
  const [label,labelClass]=app.status!=='withdrawn' && invoicePaidForApplication(app) ? ['付款已完成','paid'] : parentAppLabel(app.status,app.droppedAt)
  const invoice=invoiceForApplication(app)
  const courseNames=app.courseIds.map(id=>courseDisplayTitle(courseById(id))).filter(Boolean).join('、')
  return `<article class="application-card compact-application-card" data-course-application="${escapeHtml(app.id)}">
    <span class="status ${labelClass}">${label}</span>
    ${app.isTrial?`<span class="pill">${escapeHtml(trialApplicationLabel(app))}</span>`:''}
    <h4 class="compact-application-title">${escapeHtml(courseNames || '未选择课程')}</h4>
    <p class="item-meta">付款偏好：${escapeHtml(applicationPaymentPreference(app) || '未选择')}</p>
    <p class="application-next">${escapeHtml(parentNextAction(app))}</p>
    <details class="compact-application-details"><summary>查看详情</summary><p class="item-meta">${escapeHtml(parentApplicationNote(app))}</p>${app.droppedAt ? '<p class="tiny">账单和付款记录可在“账单”中查看，退款请联系学校。</p>' : progressTimeline(parentProgress(app))}</details>
    <div class="application-card-actions">
      ${invoice && canParentPay(app) ? `<button class="button primary" data-pay="${escapeHtml(invoice.id)}">查看付款说明</button>` : ''}
      ${trialPending(app) && app.status==='accepted' ? canEditChild(app.studentId)?`<button class="button primary" data-trial-decision="register" data-trial-application="${escapeHtml(app.id)}" ${trialRegistrationAvailable(app,S.terms.find(t=>t.id===app.termId))?'':'disabled'}>确认注册</button><button class="button secondary" data-trial-decision="withdraw" data-trial-application="${escapeHtml(app.id)}">退课</button>`:'<span class="muted tiny">需由可管理报名的家长确认注册或退课。</span>' : `<button class="button secondary" data-parent-withdraw="course:${escapeHtml(app.id)}" ${app.status==='withdrawn' ? 'disabled' : ''}>${app.droppedAt ? '已退课' : app.status==='withdrawn' ? '已撤回' : '撤回申请'}</button>`}
      ${app.status==='withdrawn' && canEditChild(app.studentId) && (parentPageEnabled('camp') || !app.courseIds.some(id=>isCamp(courseById(id)))) ? `<button class="button primary" data-parent-resubmit="course:${escapeHtml(app.id)}">重新申请</button>` : ''}
    </div>
  </article>`
}

let applicationCarouselObserver
function bindApplicationCarousels() {
  applicationCarouselObserver?.disconnect()
  const update=rail=>{
    const row=rail.closest('.student-application-row'),end=Math.max(0,rail.scrollWidth-rail.clientWidth)
    row.querySelector('[data-application-scroll="-1"]').disabled=rail.scrollLeft<=1
    row.querySelector('[data-application-scroll="1"]').disabled=rail.scrollLeft>=end-1
  }
  const move=(rail,direction)=>{
    const card=rail.querySelector('.application-card'),distance=(card?.getBoundingClientRect().width || rail.clientWidth)+12
    rail.scrollBy({left:direction*distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  const rails=$$('.application-carousel')
  if(!rails.length)return
  applicationCarouselObserver=new ResizeObserver(entries=>entries.forEach(entry=>update(entry.target)))
  rails.forEach(rail=>{
    const row=rail.closest('.student-application-row')
    row.querySelectorAll('[data-application-scroll]').forEach(button=>button.onclick=()=>move(rail,Number(button.dataset.applicationScroll)))
    rail.onscroll=()=>update(rail)
    rail.onkeydown=event=>{
      if(event.target!==rail || !['ArrowLeft','ArrowRight'].includes(event.key))return
      event.preventDefault();move(rail,event.key==='ArrowLeft'?-1:1)
    }
    applicationCarouselObserver.observe(rail)
    update(rail)
  })
}

function childrenPage() {
  const rows = activeChildren().map((student) => {
    const appCount = parentApplications().filter((app) => app.studentId === student.id).length
    const transportCount = S.transportRequests.filter((request) => request.studentId === student.id).length
    return `<article class="child-card">
      <div class="child-review-banner ${currentReviewTerm() && studentNeedsTermReview(student) ? 'needs-review' : ''}">${currentReviewTerm() ? `<span class="status ${studentNeedsTermReview(student) ? 'pending' : 'paid'}">${studentNeedsTermReview(student) ? '待确认本学期资料' : '本学期资料已确认'}</span>` : ''}<button class="button secondary" data-child-edit="${student.id}">${canEditChild(student.id) ? studentNeedsTermReview(student) ? '核对本学期资料' : '编辑档案' : '查看档案'}</button></div>
      <div class="application-card-head"><div><p class="item-title">${escapeHtml(student.name)}</p><p class="item-meta student-number">学号：${escapeHtml(student.studentNumber || '待分配')}</p><p class="item-meta">${escapeHtml(gradeLabel(student.grade) || '年级待填')} · ${escapeHtml(student.school || '学校待填')}</p>${S.studentComanagers[student.id]?.length ? `<p class="child-comanagers">共同管理：${S.studentComanagers[student.id].map(escapeHtml).join('、')}</p>` : ''}</div><div class="mini-avatar">${initials(student.name)}</div></div>
      <div class="child-detail-grid">
        <div class="child-allergy-detail"><small>过敏 / 注意事项</small><strong>${escapeHtml(student.allergies || '未填写')}</strong></div>
        <div><small>紧急联系人</small><strong>${emergencyContactSummary(student)}</strong></div>
        <div><small>儿医</small><strong>${escapeHtml(student.pediatrician || '未填写')} · ${escapeHtml(student.pediatricianPhone || '')}</strong></div>
        <div><small>课程申请</small><strong>${appCount} 个</strong></div>
        <div><small>校车申请</small><strong>${transportCount} 个</strong></div>
      </div>
      ${permissionForChild(student.id) !== 'manage' ? `<p class="muted">${parentPermissionLabel(permissionForChild(student.id))}</p>` : ''}
      <div class="application-card-actions child-course-actions">
        ${canEditChild(student.id) ? `<button class="button primary" data-child-course="${student.id}">添加课程</button>` : ''}
        <button class="button secondary" data-child-transport="${student.id}">${canEditChild(student.id) ? '申请校车' : '查看校车'}</button>
      </div>
      ${canDeleteChild(student) ? `<div class="child-card-footer"><button class="button secondary child-delete-button" data-child-delete="${student.id}">移除档案</button></div>` : ''}
    </article>`
  }).join('')
  return `${head('CHILDREN', '孩子档案', '先添加孩子资料，再为孩子添加课程和校车申请。', '<button class="button primary" data-child-new>＋ 添加孩子</button>')}
    <section class="card">
      <div class="section-title"><div><h2>我的孩子</h2><p>学校、年级、紧急联系和健康信息都归属于孩子档案。</p></div></div>
      ${S.studentComanagerError ? `<p role="alert">${escapeHtml(errorLabel(S.studentComanagerError))}</p>` : ''}${rows ? `<div class="child-grid">${rows}</div>` : '<p class="muted">还没有孩子档案。请先添加孩子，再申请课程或校车服务。</p>'}
    </section>`
}

function coursesPage(camp = false) {
  const currentTerm = activeTerm()
  const filters = catalogFilters()
  if (S.role === 'admin' && currentTerm?.id && (S.termFilter === 'all' || !availableTerms().some((term) => term.id === S.termFilter))) {
    S.termFilter = currentTerm.id
  }
  const visibleCourses = courses.filter((course) => (
    (!courseIsDeleted(course) || (S.role === 'admin' && filters.showDeleted)) && course.cat !== '课后班' && isCamp(course) === camp
    && (S.role === 'admin'
      ? termMatches(course)
      : (courseStatus(course) === 'open' && (!course.termId || course.termId === currentTerm?.id)))
  ))
  const categories = [...new Set(['中文', '数学', '美术', '舞蹈', '阅读', '音乐', ...visibleCourses.map((course) => course.cat)])].filter((category) => category && category !== 'Camp')
  const title = camp ? (S.role === 'admin' ? '营队管理' : '营队报名') : (S.role === 'admin' ? '课程管理' : '提交课程申请')
  return `${head(camp ? 'CAMP' : 'APPLICATION', title, S.role === 'admin' ? '维护开放项目、容量、费用，并安排授课老师。' : '选择意向项目后提交申请；不会立即生成账单或付款链接。', S.role === 'admin' ? `<button class="button primary" data-course-new>＋ 新建${camp ? '营队' : '课程'}</button>` : '')}
    ${termSelector({ deletedToggle: true })}
    ${S.role === 'admin' ? courseEnrollmentSummary(visibleCourses) : ''}
    ${S.role === 'parent' ? `<div class="course-student-filter-row"><label class="field-label">按学生筛选<select class="field-input" id="course-student-filter"><option value="">所有学生</option>${activeChildren().map((student) => `<option value="${student.id}" ${S.courseStudentFilter === student.id ? 'selected' : ''}>${escapeHtml(student.name)} · ${escapeHtml(gradeLabel(student.grade))}</option>`).join('')}</select></label>${!camp ? '<p class="course-grade-adjustment-note">如需特殊调整课程年级，请报名后联系学校。</p>' : ''}</div>` : ''}
    <div class="catalog-filters">
      <label class="field-label">搜索<input class="field-input" id="course-search" value="${escapeHtml(filters.query)}" placeholder="搜索${camp ? '营队' : '课程'}名称..."></label>
      ${!camp ? `<label class="field-label">种类<select class="field-input" id="course-category-filter"><option value="">所有种类</option>${categories.map((category) => `<option value="${escapeHtml(category)}" ${filters.category === category ? 'selected' : ''}>${escapeHtml(category)}</option>`).join('')}</select></label>` : ''}
      <label class="field-label">适用年级<select class="field-input" id="course-grade-filter"><option value="">所有年级</option>${gradeLabels.map((grade) => `<option value="${grade}" ${filters.grade === grade ? 'selected' : ''}>${gradeLabel(grade)}</option>`).join('')}</select></label>
      <label class="field-label">卡片排序<select class="field-input" id="course-card-sort">${[['default', '默认顺序'], ['name-asc', '课程名称：升序'], ['name-desc', '课程名称：降序'], ['grade-asc', '适用年级：从低到高'], ['grade-desc', '适用年级：从高到低']].map(([value, label]) => `<option value="${value}" ${filters.sort === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    </div>
    ${visibleCourses.length ? `<div class="course-grid">${visibleCourses.map(courseCard).join('')}</div><p class="muted" id="course-filter-empty" hidden>没有符合当前筛选条件的${camp ? '营队' : '课程'}。</p>` : `<section class="card"><p class="muted">${S.role === 'admin' ? `暂无${camp ? '营队' : '课程'}，可点击上方按钮新建。` : `当前学期暂无开放报名的${camp ? '营队' : '课程'}。`}</p></section>`}
    ${S.role==='admin' && camp ? adminCourseApplicationsPanel(true) : ''}`
}

function courseEnrollmentSummary(courseList) {
  const filters = S.enrollmentFilters[catalogKey()]
  const groups = new Map()
  courseList.forEach((course) => {
    groups.set(course.id, { subject: courseDisplayTitle(course), grades: courseEligibleGrades(course), course })
  })
  const rows = [...groups.values()].map((group) => {
    const courseApps = filteredApplications().filter((app) => app.courseIds.includes(group.course.id))
    const pending = courseApps.filter((app) => ['submitted', 'under_review', 'waitlisted'].includes(app.status)).length
    const accepted = courseApps.filter((app) => ['accepted', 'payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)).length
    const enrolled = courseCapacity(group.course,S.applications,S.enrollments).enrolled
    const status = courseStatus(group.course)
    return [`<button type="button" class="text-button" data-course-roster="${escapeHtml(group.course.id)}">${escapeHtml(group.subject)}</button>`, group.grades.slice().sort(compareGrades).map(gradeLabel).join(' / ') || '所有年级', String(courseApps.length), String(pending), String(accepted), String(enrolled), `<span class="status ${status === 'deleted' ? 'deleted' : status === 'open' ? 'paid' : 'pending'}">${escapeHtml(statusLabel(status))}</span>`, `<button class="button secondary compact-action" type="button" data-course-roster="${escapeHtml(group.course.id)}">查看名单</button>`]
  })
  const grades = gradeLabels
  return `<section class="card table-card" id="course-enrollment-summary"><div class="section-title"><div><h2>${S.page === 'camp' ? '营队人数' : '课程人数'}</h2><p>人数为课程总人数；年级按适用学生年级筛选。</p></div></div>
    <div class="catalog-filters">
      <label class="field-label">课程名称<input class="field-input" id="enrollment-name-filter" value="${escapeHtml(filters.name)}" placeholder="搜索课程名称..."></label>
      <label class="field-label">适用学生年级<select class="field-input" id="enrollment-grade-filter"><option value="">所有年级</option>${grades.map((grade) => `<option value="${grade}" ${filters.grade === grade ? 'selected' : ''}>${gradeLabel(grade)}</option>`).join('')}</select></label>
      <label class="field-label">排序<select class="field-input" id="enrollment-sort">${[['default', '默认顺序'], ['name-asc', '课程名称：升序'], ['name-desc', '课程名称：降序'], ['grade-asc', '年级：从低到高'], ['grade-desc', '年级：从高到低']].map(([value, label]) => `<option value="${value}" ${filters.sort === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
    </div>${table(rows, ['课程名称', '适用学生年级', '总申请', '待处理', '通过', '正式报名', '状态', '学生清单'], courseList.map((course) => course.id))}<p class="muted" id="enrollment-filter-empty" hidden>没有符合筛选条件的记录。</p><div class="admin-recent-pagination"><button type="button" class="button secondary" data-enrollment-page="previous">上一页</button><span id="enrollment-page-summary"></span><button type="button" class="button secondary" data-enrollment-page="next">下一页</button></div></section>`
}

function compareGrades(left, right) {
  return compareCourseGrades(left.split(' / '), right.split(' / '))
}

function filterEnrollmentSummary() {
  const section = $('#course-enrollment-summary')
  if (!section) return
  const filters = S.enrollmentFilters[catalogKey()]
  const rows = Array.from(section.querySelectorAll('tbody tr'))
  const nameOf = (row) => row.cells[0].textContent
  const comparator = createCourseComparator(courses, { sort: filters.sort, titleOf: courseDisplayTitle, gradesOf: courseEligibleGrades })
  rows.sort((left, right) => comparator(courseById(left.dataset.courseId), courseById(right.dataset.courseId)))
  const matches=rows.filter(row=>nameOf(row).toLowerCase().includes(filters.name.trim().toLowerCase()) && (!filters.grade || !courseEligibleGrades(courseById(row.dataset.courseId)).length || courseEligibleGrades(courseById(row.dataset.courseId)).includes(filters.grade)))
  const pages=Math.max(1,Math.ceil(matches.length/10)),page=Math.max(0,Math.min(S.enrollmentPages[catalogKey()] || 0,pages-1))
  S.enrollmentPages[catalogKey()]=page
  const visible=new Set(matches.slice(page*10,page*10+10))
  rows.forEach(row=>{row.hidden=!visible.has(row);section.querySelector('tbody').append(row)})
  $('#enrollment-filter-empty').hidden=matches.length>0
  $('#enrollment-page-summary').textContent=`第 ${page+1} / ${pages} 页 · 共 ${matches.length} 门 · 每页最多 10 门课程`
  $('[data-enrollment-page="previous"]').disabled=page===0
  $('[data-enrollment-page="next"]').disabled=page>=pages-1
}

function showCourseStudentList(courseId) {
  if(S.role!=='admin')return
  const course=courseById(courseId)
  if(!course)return
  const people=new Map()
  S.applications.filter(app=>app.courseIds.includes(courseId) && !app.supersededAt && (!course.termId || app.termId===course.termId)).forEach(app=>people.set(app.studentId,{student:S.students.find(s=>s.id===app.studentId),app,name:app.student}))
  S.enrollments.filter(e=>e.courseId===courseId && e.status==='active' && (!course.termId || e.termId===course.termId)).forEach(e=>{if(!people.has(e.studentId))people.set(e.studentId,{student:S.students.find(s=>s.id===e.studentId),name:e.student,enrolled:true})})
  const rows=[...people.entries()].sort(([,a],[,b])=>(a.student?.name || a.name || '').localeCompare(b.student?.name || b.name || '')).map(([id,{student,app,name,enrolled}])=>[adminStudentLink(id,student?.name || name || '姓名待填写'),escapeHtml(gradeLabel(student?.grade || app?.grade)),escapeHtml(student?.deletedAt?'档案已移除':enrolled?'已入班':adminStatusLabel(app)[0]),escapeHtml(app?.isTrial?trialApplicationLabel(app):'正式申请')])
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><h2>${escapeHtml(courseDisplayTitle(course))} · 学生清单</h2><p class="muted">${people.size} 位学生 · 同一学期 · 含当前申请和正式报名</p></div><button class="icon-button" data-close>×</button></div><div class="modal-content">${rows.length?table(rows,['学生','学生年级','申请状态','申请类型']):'<p class="muted">这门课程暂无学生。</p>'}</div></div></div>`)
  modalBind()
  $$('#modal [data-admin-student-open]').forEach(button=>button.onclick=()=>{const id=button.dataset.adminStudentOpen;$('#modal')?.remove();openAdminStudent(id)})
}

function courseCard(course) {
  const deleted = courseIsDeleted(course)
  const open = courseStatus(course) === 'open'
  const months = course.billingMonths || 4.5
  const visual = courseVisual(course)
  const seats = courseCapacity(course,S.applications,S.enrollments)
  const applicants=isProductionConnected ? S.courseApplicationCounts[course.id] : courseApplicantCounts(course,S.applications,S.students)
  const billingNote = courseAllowsMonthly(course)
    ? `${course.term} · 可按月或整学期付款${courseFees(course).map(fee=>` · ${fee.label} ${usd(fee.amount)}（${fee.required?'必购':'可选'}）`).join('')}`
    : `${course.term} · 整学期价格${courseFees(course).map(fee=>` · ${fee.label} ${usd(fee.amount)}（${fee.required?'必购':'可选'}）`).join('')}`
  return `<article class="course-card" data-course-id="${course.id}" data-cat="${course.cat}" data-key="${escapeHtml(`${course.title} ${course.en}`)}">
    <div class="course-cover ${visual.color}"><span>${visual.icon}</span><i>${course.cat}</i></div>
    <div class="course-body"><small>${course.en}</small><h2>${courseDisplayTitle(course)}</h2><p>${escapeHtml(course.desc || '')}</p>
      <ul><li>▣ ${courseDisplayTime(course)}</li><li>♙ ${escapeHtml(courseTeacherName(course))}</li><li>${courseEligibleGrades(course).map(gradeLabel).join(' / ') || '所有年级'}</li></ul>
      ${S.role==='parent' && !isCamp(course) && !deleted ? `<div class="course-applicant-counts" aria-label="课程申请人数">${!S.courseApplicationCountsError && applicants ? `<span>注册申请 <b>${applicants.registration}</b> 人</span><span>试课申请 <b>${applicants.trial}</b> 人</span>` : '<span class="muted">申请人数暂不可用，请刷新重试</span>'}</div>` : ''}
      <div class="course-footer"><div><strong>${usd(courseSemesterTuition(course, months))} / 学期</strong>${courseAllowsMonthly(course) ? `<strong class="semester-price">${usd(courseMonthlyTuition(course))} / 月</strong>` : ''}<small>${billingNote}</small></div>
        ${S.role === 'admin' ? deleted ? '<div class="admin-actions"><span class="status deleted">已删除</span></div>' : `<div class="admin-actions"><span class="status ${open ? 'paid' : 'pending'}">${open ? '开放报名' : '已关闭'}</span><button class="button secondary" data-course-toggle="${course.id}">${open ? '关闭报名' : '开放报名'}</button><button class="button secondary" data-course-edit="${course.id}">编辑课程</button></div>` : deleted ? '' : `<button class="button primary" data-apply="${course.id}">申请</button>`}
      </div>
      ${S.role === 'admin' && !deleted ? `<div class="seats"><span style="width:${seats.percent}%"></span><small title="审核通过或正式入班后占用名额；待审核、候补、撤回及退课不占名额">剩余 ${seats.remaining} 个名额（已占 ${seats.occupied} / 共 ${seats.capacity}）${seats.overCapacity?` · 超出 ${seats.overCapacity} 人`:""}</small></div>` : ''}
    </div>
  </article>`
}

function messagesPage() {
  const threads = messageThreads()
  if (S.role === 'parent' && !threads.length) {
    threads.push({
      id: adminMessageThreadId(),
      type: 'admin',
      title: '招生办公室',
      subtitle: '还没有报名课程也可以联系学校',
      icon: '招'
    })
  }
  if (threads.length && !threads.some((thread) => thread.id === S.thread)) S.thread = threads[0].id
  const activeThread = threads.find((thread) => thread.id === S.thread) || threads[0] || null
  if (activeThread) S.thread = activeThread.id
  const canSendMessage = (Boolean(activeThread) || S.role === 'parent') && (S.role !== 'parent' || activeThread?.type !== 'course' || parentApplications().some(app => app.courseIds.includes(activeThread.course.id) && canEditChild(app.studentId)) || S.enrollments.some(item => item.courseId === activeThread.course.id && canEditChild(item.studentId)))
  const msgs = activeThread ? S.messages.filter((message) => message[0] === activeThread.id) : []
  const subtitle = S.role === 'admin'
    ? '管理员可以查看家长私聊，也可以进入所有课程群聊。'
    : S.role === 'teacher'
    ? '老师可以按课程给班级发送群消息。'
    : '家长可以联系招生办公室；报名或申请课程后，会出现对应班级消息频道。'
  return `${head('MESSAGES', '家校消息', subtitle)}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>频道</h3></div>${threads.length ? threads.map((thread) => {
        const latest = [...S.messages].reverse().find((message) => message[0] === thread.id)
        return `<button data-thread="${thread.id}" class="${S.thread === thread.id ? 'active' : ''}"><div class="mini-avatar">${thread.icon}</div><div><strong>${thread.title}</strong><span>${latest?.[3] || thread.subtitle}</span></div></button>`
      }).join('') : '<p class="muted" style="padding:18px">暂无消息频道。</p>'}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${activeThread?.icon || '招'}</div><div><strong>${activeThread?.title || '招生办公室'}</strong><span>${activeThread?.subtitle || '招生沟通'}</span></div></div><div class="chat-body"><div class="date-chip">消息记录</div>${msgs.length ? msgs.map(localMessageBubble).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="${canSendMessage ? '输入消息...' : '暂无可发送的频道'}" ${canSendMessage ? '' : 'disabled'}><button class="send-button" ${canSendMessage ? '' : 'disabled'}>➤</button></form></section>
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
  const activeParentName = parentConversationTitle(activeParentId, msgs[0]?.parent || '家长')
  const threads = S.role === 'admin'
    ? parentIds.map((parentId) => {
      const latest = [...S.portalMessages].reverse().find((message) => message.parentId === parentId)
      return [parentId, parentConversationTitle(parentId, latest?.parent || '家长'), latest?.body || '点击查看消息']
    })
    : [['office', '招生办公室', '招生沟通']]
  return `${head('MESSAGES', '家校消息', '家长和招生办公室的消息会保存到系统里。')}
    <div class="messaging card">
      <aside class="thread-list"><div class="thread-head"><h3>对话</h3></div>${threads.length ? threads.map((thread) => `<button data-thread="${thread[0]}" class="${(S.role === 'admin' ? S.thread === thread[0] : true) ? 'active' : ''}"><div class="mini-avatar">${initials(thread[1])}</div><div><strong>${thread[1]}</strong><span>${thread[2]}</span></div></button>`).join('') : '<p class="muted" style="padding:18px">暂无消息</p>'}</aside>
      <section class="chat"><div class="chat-head"><div class="mini-avatar teacher">${S.role === 'admin' ? initials(activeParentName) : '招'}</div><div><strong>${S.role === 'admin' ? activeParentName : '招生办公室'}</strong><span>${S.role === 'admin' ? '家长对话' : '招生沟通'}</span></div></div><div class="chat-body"><div class="date-chip">消息记录</div>${msgs.length ? msgs.map(portalMessageBubble).join('') : '<div class="empty-chat"><p>还没有消息</p></div>'}</div><form class="composer"><button type="button" class="icon-button">＋</button><input id="msg" placeholder="${S.role === 'admin' && !activeParentId ? '暂无家长消息' : '输入消息...'}" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}><button class="send-button" ${S.role === 'admin' && !activeParentId ? 'disabled' : ''}>➤</button></form></section>
    </div>`
}

function homeworkDownloadButtons(homework) {
  if (homework.files?.length) return `<div class="homework-attachments">${homework.files.map(file => `<button class="button secondary compact-action" data-homework-download="${escapeHtml(file.id)}">下载 ${escapeHtml(file.name)}</button>`).join('')}</div>`
  if (homework.summary?.trim()) return `<a class="button secondary" href="data:text/plain;charset=utf-8,${encodeURIComponent(homework.summary)}" download="${escapeHtml(homework.filename || 'homework.txt')}">下载作业</a>`
  return '<span class="status pending">未发布</span>'
}

function galleryPage() {
  const familyCourseIds = new Set(S.enrollments.filter(item => item.status === 'active' && activeChildren().some(child => child.id === item.studentId)).map(item => item.courseId))
  const homeworkRows = S.homework.filter((homework) => !courseIsDeleted(courseById(homework.courseId)) && (S.role !== 'parent' || familyCourseIds.has(homework.courseId))).map((homework) => {
    const course = courseById(homework.courseId)
    const teacherName = courseTeacherName(course || { teacher: homework.teacher })
    const published = homeworkIsPublished(homework)
    return `<article class="homework-item">
      <div class="course-symbol ${course?.color || 'sun'}">${course?.icon || '作'}</div>
      <div>
        <strong>${escapeHtml(homework.title)}</strong>
        <span>${escapeHtml(course?.title || '课程')} · ${escapeHtml(teacherName)} · ${escapeHtml(homework.due || '完成时间待定')}${homework.due ? ' 前完成' : ''}</span>
        <p>${published ? homework.files?.length ? `${homework.files.length} 个作业文件` : escapeHtml(homework.summary) : '老师尚未发布作业。发布后家长登录即可查看和下载。'}</p>
      </div>
      ${homeworkDownloadButtons(homework)}
    </article>`
  }).join('')
  const parentHomework = S.role === 'parent'
    ? `<section class="homework-update card">
        <div>
          <span class="eyebrow">每周作业</span>
          <strong>课程作业下载</strong>
          <p>已报名课程的作业文件 · 仅登录后可见，不通过邮件发送</p>
          <small>登录后可查看作业，系统不会通过邮件发送作业。</small>
        </div>
      </section>
      <section class="homework-list">
        ${S.homeworkError ? `<p role="alert">${escapeHtml(errorLabel(S.homeworkError))}</p>` : homeworkRows || '<p class="muted">暂无已发布作业。</p>'}
      </section>`
    : ''
  return `${head('HOMEWORK', '课程作业', S.role === 'parent' ? '查看已报名课程的作业文件和完成时间。' : '查看课程已发布的作业文件和完成时间。')}
    ${parentHomework || `<section class="homework-list">${S.homeworkError ? `<p role="alert">${escapeHtml(errorLabel(S.homeworkError))}</p>` : homeworkRows || '<p class="muted">暂无已发布作业。</p>'}</section>`}`
}

function table(rows, heads, courseIds = []) {
  return `<div class="table-scroll"><table><thead><tr>${heads.map((head) => `<th>${head}</th>`).join('')}</tr></thead><tbody>${rows.map((row, rowIndex) => `<tr${courseIds[rowIndex] ? ` data-course-id="${escapeHtml(courseIds[rowIndex])}"` : ''}>${row.map((cell, index) => `<td>${index === 0 ? `<b>${cell}</b>` : cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}

function billingPage() {
  const admin = S.role === 'admin'
  // Server RLS and parentViewData already restrict invoices to accessible children.
  // Retain historical invoices when their original course has been dropped.
  const visibleInvoices = availableInvoices()
  const activeInvoices=visibleInvoices.filter(invoice=>invoice.status!=='void')
  const paidTotal = activeInvoices.reduce((sum, invoice) => sum + (invoice.paid || 0), 0)
  const dueTotal = activeInvoices.reduce((sum, invoice) => sum + (invoice.payableVersion===false?0:invoice.liveBalance ?? Math.max(0, (invoice.total || 0) - (invoice.paid || 0))), 0)
  const unpaidCount = activeInvoices.filter((invoice) => invoice.status !== 'paid' && invoice.payableVersion!==false).length
  const transactionPage=recentTransactionPage(visibleInvoices,{termId:activeTerm()?.id,query:S.billingTransactionQuery,status:S.billingTransactionStatus,page:S.billingTransactionPage})
  S.billingTransactionPage=transactionPage.page
  const transactionInvoices=admin?transactionPage.items.map(invoice=>({...invoice,versionNumber:S.invoiceVersions.find(v=>v.id===invoice.paymentVersionId)?.versionNumber || invoice.versionNumber})):visibleInvoices
  const transactionControls=admin?`<div class="form-grid"><label>搜索学生姓名<input class="field-input" type="search" id="transaction-student-search" value="${escapeHtml(S.billingTransactionQuery)}" placeholder="输入学生姓名"></label><label>支付状态<select class="field-input" id="transaction-payment-status">${[['all','全部状态'],['unpaid','未付款'],['partial','部分付款'],['paid','已付款']].map(([value,label])=>`<option value="${value}" ${S.billingTransactionStatus===value?'selected':''}>${label}</option>`).join('')}</select></label></div>`:''
  const transactionPagination=admin?`<div class="admin-actions"><button class="button secondary" data-transaction-page="previous" ${transactionPage.page===0?'disabled':''}>上一页</button><span>第 ${transactionPage.page+1} / ${transactionPage.pages} 页 · 共 ${transactionPage.total} 条 · 每页 20 条</span><button class="button secondary" data-transaction-page="next" ${transactionPage.page>=transactionPage.pages-1?'disabled':''}>下一页</button></div>`:''
  const rows = transactionInvoices.map((invoice) => {
    const paid = invoice.status === 'paid'
    const partial = invoice.status === 'partial' || ((invoice.paid || 0) > 0 && (invoice.paid || 0) < (invoice.total || 0))
    const balance = Math.max(0, (invoice.total || 0) - (invoice.paid || 0))
    const paymentProgress = `<div class="payment-progress"><strong>${usd(invoice.total)}</strong><span>已付 ${usd(invoice.paid || 0)}</span><span>余额 ${usd(balance)}</span></div>`
    const actions = `<div class="admin-actions"><button class="icon-button" data-invoice="${invoice.id}" aria-label="查看账单 ${escapeHtml(invoiceDisplayNumber(invoice))}">▤</button>${admin && !paid && invoice.status!=='void' ? `<button class="button rust compact-action" data-invoice-confirm="${invoice.id}">确认收款</button>` : ''}</div>`
    return [escapeHtml(invoiceDisplayNumber(invoice)), invoicePeriodLabel(invoice), invoice.due, invoice.student, invoice.item, paymentMethodLabel(invoice.method), paymentProgress, `<span class="status ${paid ? 'paid' : 'pending'}">${invoiceWorkflowStatus(invoice)}</span>${invoiceDeliveryStatus(invoice)!==invoiceWorkflowStatus(invoice) ? `<span class="tiny invoice-delivery-state">${invoiceDeliveryStatus(invoice)}</span>` : ''}`, actions]
  })
  const parentInvoiceRows=admin ? [] : parentInvoiceVersions().map(version=>{
    const invoice=publishedInvoiceModel(version),number=escapeHtml(invoiceDisplayNumber(invoice))
    const latest=visibleInvoices.some(item=>item.versionId===version.id)
    const paymentLabel=version.isPaymentVersion ? version.currentBalance===0 ? '已结清' : version.payable ? '待付款' : '付款已暂停' : '仅供查看'
    return [
      `<span class="parent-invoice-number">${number}</span><span class="parent-invoice-meta">${escapeHtml(invoice.student)} · ${escapeHtml(invoicePeriodLabel(invoice))}</span><span class="parent-invoice-meta">第 ${version.versionNumber} 版<span class="parent-invoice-generated"> · ${escapeHtml(formatStudentStampTime(version.createdAt))}</span></span>`,
      `<strong class="parent-invoice-total">${usd(invoice.total || 0)}</strong><span class="parent-invoice-meta">该版已付 ${usd(invoice.paid || 0)}</span>${version.isPaymentVersion && version.currentBalance!=null?`<span class="parent-invoice-meta">余额 ${usd(version.currentBalance)}</span>`:''}`,
      `<span class="status ${version.isPaymentVersion && version.currentBalance===0?'paid':'pending'}">${paymentLabel}</span><span class="parent-invoice-meta">${version.isPaymentVersion?'指定付款版本':latest?'最新公开版本':'参考版本'}</span>`,
      `<div class="admin-actions"><button class="button secondary compact-action" data-version-view="${version.id}" aria-label="查看账单 ${number}">查看</button><button class="button primary compact-action" data-version-download="${version.id}" aria-label="下载账单 ${number}">下载<span class="parent-invoice-pdf-label"> PDF</span></button></div>`
    ]
  })
  return `${head('BILLING', admin ? '财务与账单' : '账单与付款', admin ? '管理账单、收款、付款提醒及账户余额。' : '这里显示学校已公开的账单版本，可查看或下载。PDF 内容以该版本生成时为准。',admin?'<button class="button secondary" type="button" data-student-credits>学生抵扣余额</button>':'')}
    ${admin ? `<div class="stat-grid">${stat('$', '已收款', usd(paidTotal), '已确认到账', 'green')}${stat('◷', '待收款', usd(dueTotal), `${unpaidCount} 张账单`, 'gold')}${stat('▣', '付款方式', payLabel(), 'Zelle 或 Stripe', 'rust')}</div>` : parentBillingOverviewCard()}
    ${creditAccountPanel()}
    ${admin ? combinedBillingDrafts() : ''}
    <section class="card table-card" id="recent-transactions"><div class="section-title"><div><h2>${admin ? '最近交易' : '账单历史'}</h2><p>${admin ? escapeHtml(termDisplayName(activeTerm()))+' · '+transactionPage.total+' 条账单' : parentInvoiceVersions().length+' 个公开版本'}</p></div>${admin ? '<button class="button secondary" data-toast="CSV 导出会在管理后台启用">⇩ 导出</button>' : ''}</div>${transactionControls}${admin ? table(rows, ['账单', '账期', '到期', '学生', '项目', '付款方式', '付款进度', '状态', ''])+transactionPagination : `<div class="parent-invoice-list">${parentInvoiceRows.length?table(parentInvoiceRows,['账单','金额','付款状态','操作']):'<p class="muted">暂无已公开的账单。学校公开后，您可以在这里查看和下载。</p>'}</div>`}</section>`
}

const creditBalance=studentId=>studentCreditBalance(S.credits,studentId)

function creditAccountPanel() {
  if(S.role==='admin')return ''
  if(S.creditError)return '<section class="credit-account"><h2>学生抵扣余额</h2><p>抵扣余额暂不可用，请联系学校。</p></section>'
  const students=activeChildren().filter(student=>student.parentId===S.user?.id || S.studentPermissions?.[student.id])
  const rows=S.credits.filter(entry=>students.some(student=>student.id===entry.student_id)).map(entry=>[formatStudentStampTime(entry.created_at),escapeHtml(students.find(s=>s.id===entry.student_id)?.name || ''),usd(entry.amount_cents/100),escapeHtml(entry.reason)])
  return `<section class="card credit-account"><h2>学生抵扣余额</h2><div class="stat-grid">${students.map(student=>`<div class="order-box"><strong>${escapeHtml(student.name)}</strong><b>${usd(creditBalance(student.id)/100)}</b></div>`).join('')}</div><p class="tiny">每位学生的余额仅用于该学生的账单。</p>${rows.length?table(rows,['日期','学生','金额','原因']):'<p class="muted">暂无抵扣记录。</p>'}</section>`
}

function studentCreditModal() {
  const page=studentCreditPage(S.students,S.credits,S.studentCreditPage);S.studentCreditPage=page.page
  const rows=page.items.map(student=>[escapeHtml(student.name)+(student.deletedAt?'（档案已移除）':''),escapeHtml(student.studentNumber || ''),usd(student.balance/100)])
  return `<div class="modal-layer" id="modal"><div class="modal invoice-preview-modal student-credit-modal" role="dialog" aria-modal="true" aria-labelledby="student-credit-title"><div class="modal-head"><h2 id="student-credit-title">学生抵扣余额</h2><button class="icon-button" data-close>×</button></div><div class="modal-content"><h3>有余额的学生</h3>${rows.length?table(rows,['学生','学号','可用余额']):'<p class="muted">暂无有余额的学生。</p>'}<div class="admin-actions"><button class="button secondary" type="button" data-credit-page="previous" ${page.page===0?'disabled':''}>上一页</button><span>第 ${page.page+1} / ${page.pages} 页 · 共 ${page.total} 人 · 每页最多 10 人</span><button class="button secondary" type="button" data-credit-page="next" ${page.page>=page.pages-1?'disabled':''}>下一页</button></div><h3>调整学生余额</h3><form class="auth-form" id="credit-adjust-form"><label>学生<select class="field-input" id="credit-student" required><option value="">选择学生</option>${activeChildren().map(student=>`<option value="${escapeHtml(student.id)}">${escapeHtml(student.name)} · ${escapeHtml(student.studentNumber || '')} · ${usd(creditBalance(student.id)/100)}</option>`).join('')}</select></label><div class="form-grid"><label>操作<select class="field-input" id="credit-direction"><option value="1">增加抵扣余额</option><option value="-1">扣减抵扣余额</option></select></label><label>金额<input class="field-input" id="credit-amount" type="number" min="0.01" step="0.01" required></label></div><label>原因<select class="field-input" id="credit-reason" required><option value="">请选择原因</option>${creditReasonOptions.map(reason=>`<option value="${reason}">${reason}</option>`).join('')}<option value="other">其他原因</option></select></label><label id="credit-other-reason-field" style="display:none">其他原因<input class="field-input" id="credit-other-reason" maxlength="500" placeholder="请填写其他原因" disabled></label><p id="student-credit-error" role="alert">${S.creditError?'抵扣账目暂不可用，请稍后重试。':''}</p><button type="submit" class="button primary" ${S.creditError?'disabled':''}>保存调整</button></form></div></div></div>`
}

function showStudentCreditModal(values={}) {
  if(S.role!=='admin')return
  $('#modal')?.remove();document.body.insertAdjacentHTML('beforeend',studentCreditModal());modalBind()
  for(const [id,value] of Object.entries(values)){const input=$('#'+id);if(input)input.value=value}
  const toggleReason=()=>{const other=$('#credit-reason').value==='other';$('#credit-other-reason-field').style.display=other?'grid':'none';$('#credit-other-reason').disabled=!other;$('#credit-other-reason').required=other}
  $('#credit-reason').onchange=toggleReason;toggleReason()
  $('#credit-adjust-form').onsubmit=handleCreditAdjustment
  $$('[data-credit-page]').forEach(button=>button.onclick=()=>{
    const draft=Object.fromEntries(['credit-student','credit-direction','credit-amount','credit-reason','credit-other-reason'].map(id=>[id,$('#'+id)?.value || '']))
    S.studentCreditPage=Math.max(0,S.studentCreditPage+(button.dataset.creditPage==='next'?1:-1));showStudentCreditModal(draft)
  })
}

async function handleCreditAdjustment(event) {
  event.preventDefault()
  if(S.role!=='admin' || S.creditSaving)return
  const button=event.submitter || event.currentTarget.querySelector('[type=submit]'),studentId=$('#credit-student').value
  const rawAmount=$('#credit-amount').value,direction=Number($('#credit-direction').value),reason=($('#credit-reason').value==='other'?$('#credit-other-reason').value:$('#credit-reason').value).trim()
  const requestId=event.currentTarget.dataset.requestId || crypto.randomUUID();event.currentTarget.dataset.requestId=requestId
  try {
    const amount=invoiceAmountCents(rawAmount)*direction
    if(!studentId || !reason || !Number.isSafeInteger(amount) || !amount)throw new Error('请填写学生、有效金额和原因')
    if(!activeChildren().some(student=>student.id===studentId))throw new Error('该学生档案已移除，请重新选择学生')
    S.creditSaving=true;button.disabled=true
    if(isProductionConnected){const {error}=await (await getSupabase()).rpc('adjust_student_credit',{p_student_id:studentId,p_amount_cents:amount,p_reason:reason,p_request_id:requestId});if(error)throw error;await refreshRemoteData()}
    else {if(creditBalance(studentId)+amount<0)throw new Error('学生抵扣余额不能小于0');S.credits.unshift({id:requestId,parent_id:S.students.find(s=>s.id===studentId).parentId,student_id:studentId,amount_cents:amount,reason,created_at:new Date().toISOString()})}
    render();showStudentCreditModal({'credit-student':studentId});toast('学生抵扣余额已更新')
  } catch(error){if($('#student-credit-error'))$('#student-credit-error').textContent=error.message;button.disabled=false}
  finally {S.creditSaving=false}
}

async function applyInvoiceCredit(invoiceId, button) {
  try {
    button.disabled = true
    const invoice = (isProductionConnected?availableInvoices():S.invoices).find((item) => item.id === invoiceId)
    if (!invoice) throw new Error('账单不存在')
    if (S.role !== 'admin' && invoiceHasDeletedCourse(invoice)) throw new Error('相关课程已删除，无法抵扣或付款')
    const requestId = button.dataset.requestId || crypto.randomUUID()
    button.dataset.requestId = requestId
    if (isProductionConnected) {
      const supabase = await getSupabase()
      const { error } = await supabase.rpc('apply_student_credit', { p_invoice_id: invoiceId, p_request_id: requestId })
      if (error) throw error
      await refreshRemoteData()
    } else {
      const parentId = invoice.parentId || S.user?.id,studentId=invoice.studentId
      const selected=S.invoiceVersions.find(v=>v.id===invoice.paymentVersionId)
      const amount = Math.min(creditBalance(studentId), Math.round((invoice.total - (invoice.paid || 0)) * 100))
      if (amount <= 0) throw new Error('没有可用 抵扣余额 或待付金额')
      S.credits.unshift({ id: requestId, parent_id: parentId, student_id:studentId, invoice_id: invoice.id, amount_cents: -amount, reason: '账单抵扣', created_at: new Date().toISOString() })
      invoice.credit = (invoice.credit || 0) + amount / 100
      invoice.total = Math.round(invoice.total * 100 - amount) / 100
      if (invoice.total <= (invoice.paid || 0)) invoice.status = 'paid'
      captureDemoInvoiceVersions()
      const receipt=S.invoiceVersions.find(v=>v.id===invoice.currentVersionId)
      if(selected?.isPublished && receipt){selected.isPublished=false;selected.publishedAt=null;receipt.isPublished=true;receipt.firstPublishedAt ||= new Date().toISOString();receipt.publishedAt=new Date().toISOString();invoice.paymentVersionId=receipt.id}
    }
    $('#modal')?.remove()
    render()
    toast('抵扣余额 已抵扣账单')
  } catch (error) { toast(error.message) }
  finally { button.disabled = false }
}

function combinedBillingDrafts() {
  const groups=combinedBillingGroups().filter(group=>group.termId===activeTerm()?.id)
  const monthly=groups.filter(group=>group.month===nextMonthKey() && group.renewalLines.length)
  const monthlyNote=monthly.length ? `${monthly.length} 名学生有下月待开票月费` : '下月没有待开票月付项目（已开票或不在收费期内）'
  const rows=groups.map(group=>{
    const total=combinedInvoiceTotal(localCombinedInvoiceDraft(group))/100
    return [escapeHtml(group.parent || '家长'),escapeHtml(group.student || '学生'),escapeHtml(group.month),
      `${group.initialApps.length+group.initialTransports.length} 个首次费用项目 / ${group.renewalLines.length} 个月付项目`,
      `<b>${usd(total)}</b>`,`<button class="button primary compact-action" data-combined-invoice="${escapeHtml(group.key)}">生成账单</button>`]
  })
  return `<section class="card table-card" id="pending-invoices"><div class="section-title"><div><h2>待开票项目</h2><p>${nextMonthKey()} 月付名单 · ${monthlyNote}</p><p>${groups.length} 组待开票费用 · 按学生和月份合并，生成前可调整明细；本月已有账单时合并为新版本。</p></div></div>${rows.length?table(rows,['家长','学生','账单月份','项目','预计金额','操作']):'<p class="muted">暂无待开票项目。</p>'}</section>`
}

function parentBillingOverviewCard() {
  const invoices=availableInvoices(),month=nextMonthKey()
  const renewals=monthlyRenewalGroups({applications:parentApplications(),transports:S.transportRequests,students:S.students,courses,terms:S.terms,invoices:S.invoices,month,termId:activeTerm()?.id})
  const summary=parentBillingOverview(invoices,renewals,month,invoice=>canPayChild(invoice.studentId) && !isDeletedChild(invoice.studentId) && !invoiceHasDeletedCourse(invoice))
  const payments=summary.payable.map(invoice=>`<div class="billing-overview-invoice"><div><strong>${escapeHtml(invoice.student)}</strong><span>${escapeHtml(invoicePeriodLabel(invoice))} · ${usd(invoice.liveBalance ?? Math.max(0,invoice.total-(invoice.paid || 0)))}</span></div><button class="button cream" data-pay="${invoice.id}">查看付款说明</button></div>`).join('')
  return `<section class="card parent-billing-overview"><h2>账单与付款概览</h2><div class="billing-overview-totals"><div class="billing-overview-primary"><span>${summary.payable.length?'当前可付款金额':invoices.length?'暂无可付款项':'暂无已公开账单'}</span><strong>${usd(summary.balance)}</strong><p>${summary.payable.length?`${summary.payable.length} 张账单可付款`:'学校公开并指定付款账单后，会在这里显示付款入口。'}</p></div><div class="billing-overview-next"><span>${month} 预计应付</span><strong>${usd(summary.nextExpected)}</strong><small>含下月已出账单余额和待出月费，正式金额以学校账单为准。</small></div></div>${payments?`<div class="billing-overview-invoices">${payments}</div>`:''}<div class="billing-overview-footer"><span>已公开账单可在下方查看和下载。</span><button class="button secondary" data-billing-history-scroll>查看账单清单</button></div></section>`
}

function teacherPage() {
  const teacher = currentTeacher()
  const ownCourses = teacherCourses()
  const ownEnrollments = teacherEnrollments()
  const teacherCourseOptions = ownCourses.map((course) => `<option value="${course.id}">${courseDisplayTitle(course)}</option>`).join('')
  const latestHomework = S.homework.filter((homework) => ownCourses.some((course) => course.id === homework.courseId) && homeworkIsPublished(homework)).slice().sort((a,b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))
  if (isProductionConnected && !teacher) {
    return `${head('TEACHER WORKSPACE', '老师工作台', '请联系管理员把你的登录邮箱添加到老师管理。')}
      <section class="card"><div class="section-title"><div><h2>未绑定老师资料</h2><p>当前登录邮箱：${S.user?.email || 'unknown'}</p></div></div><p class="tiny">管理员需要在“老师管理”里新增老师，并填写同一个 email，然后在课程管理中把课程分配给这位老师。</p></section>`
  }
  return `${head('TEACHER WORKSPACE', '老师工作台', `${teacher?.full_name || '老师'} 只能看到自己负责的课程和学生。`, '<button class="button primary" data-page="teacher-profile">编辑我的资料</button>')}
    <div class="stat-grid">${stat('册', '我的课程', String(ownCourses.length), '已分配课程', 'green')}${stat('人', '我的学生', String(rosterStudentCount(ownEnrollments)), '正式报名学生', 'gold')}${stat('◌', '消息', '可用', '家校沟通', 'rust')}</div>
    <section class="two-col"><div class="card"><div class="section-title"><h2>我的课程</h2></div>${ownCourses.map(compactCourse).join('') || '<p class="muted">暂无分配课程</p>'}</div><div class="card quick-actions"><div class="section-title"><h2>快捷操作</h2></div><button data-page="roster"><b>人</b><strong>查看班级名单</strong><span>只显示我的课程学生</span></button><button data-page="messages"><b>◌</b><strong>打开消息</strong><span>查看家校沟通</span></button></div></section>
    <section class="two-col">
      <form class="card auth-form" id="homework-form">
        <div class="section-title"><div><h2>发布本周作业</h2><p>家长登录后可见，不通过邮件发送。</p></div></div>
        <label>课程<select class="field-input" id="homework-course" required>${teacherCourseOptions}</select></label>
        <label>标题<input id="homework-title" value="本周作业" required maxlength="200"></label>
        <label>完成时间<input class="field-input" id="homework-due" type="date" value="${nextMondayISO()}" required></label>
        <label>作业内容<input class="field-input" id="homework-files" type="file" accept="${homeworkAccept}" multiple required></label>
        <p class="muted">支持 PDF、Word、PPT、Excel、图片、TXT、MP3、MP4；最多 5 个文件，每个不超过 20 MB。</p><div id="homework-selected-files" class="muted" aria-live="polite"></div>
        <button class="button primary wide" id="homework-submit" type="submit" ${!ownCourses.length || S.homeworkPublishing ? 'disabled' : ''}>${S.homeworkPublishing ? '正在上传...' : '发布作业'}</button>
      </form>
      <div class="card">
        <div class="section-title"><div><h2>已发布作业</h2><p>${latestHomework.length} 条已发布</p></div></div>
        ${S.homeworkError ? `<p role="alert">${escapeHtml(errorLabel(S.homeworkError))}</p>` : latestHomework.length ? latestHomework.map((homework) => `<div class="notice"><div class="mini-avatar">作</div><div><strong>${escapeHtml(homework.title)}</strong><small>${escapeHtml(courseById(homework.courseId)?.title || '课程')} · ${escapeHtml(homework.due || '完成时间待定')}${homework.due ? ' 前完成' : ''}</small>${homework.files?.length ? '' : `<p>${escapeHtml(homework.summary || '')}</p>`}${homeworkDownloadButtons(homework)}</div></div>`).join('') : '<p class="muted">还没有发布本周作业。</p>'}
      </div>
    </section>`
}

function teacherProfilePage() {
  if (S.role !== 'teacher') return '<section class="card"><p class="muted">请切换至教师端查看我的资料。</p></section>'
  const teacher = currentTeacher()
  if (!teacher) return `${head('MY PROFILE', '我的资料', '管理自己的联系方式和家长端显示名。')}<section class="card"><p class="muted">尚未找到已启用并绑定的老师资料，请联系管理员。</p></section>`
  return `${head('MY PROFILE', '我的资料', '姓名、邮箱和启用状态由管理员维护。')}
    <section class="card"><form class="auth-form" id="teacher-self-profile-form">
      <div class="form-grid"><label>姓名<input class="field-input" value="${escapeHtml(teacher.full_name || '')}" readonly></label><label>邮箱<input class="field-input" value="${escapeHtml(teacher.email || '')}" readonly></label></div>
      <label>状态<input class="field-input" value="${teacher.active ? 'Active（启用）' : 'Inactive（停用）'}" readonly></label>
      <label>电话（必填）<input class="field-input" id="my-teacher-phone" type="tel" required autocomplete="tel" value="${escapeHtml(teacher.phone || '')}"></label>
      <label>微信（选填）<input class="field-input" id="my-teacher-wechat" value="${escapeHtml(teacher.wechat || '')}"></label>
      <label>家长端显示名（Preferred name，选填）<input class="field-input" id="my-teacher-preferred-name" value="${escapeHtml(teacher.preferred_name || '')}" placeholder="例如 Mrs. Shen"></label>
      <p class="muted">家长端的课程、消息和作业使用此称呼；留空时显示“老师”。</p>
      <div class="admin-actions"><button class="button secondary" type="reset">撤销修改</button><button class="button primary" type="submit">保存我的资料</button></div>
    </form></section>`
}

function teachersPage() {
  const rows = S.teachers.map((teacher) => [
    escapeHtml(teacher.full_name),
    escapeHtml(teacher.preferred_name?.trim() || `未填写（家长端显示原名：${teacher.full_name}）`),
    escapeHtml(teacher.email || '未填写'),
    escapeHtml(teacher.phone || '待补填'),
    escapeHtml(teacher.wechat || '未填写'),
    teacher.profile_id
      ? '<span class="status paid">已绑定账号</span>'
      : teacher.email ? '<span class="status pending">待邀请激活</span>' : '<span class="status pending">未填写邮箱</span>',
    courses.filter((course) => !courseIsDeleted(course) && course.teacherId === teacher.id).map(courseDisplayTitle).join('<br>') || '暂未安排',
    `<span class="status ${teacher.active ? 'paid' : 'pending'}">${teacher.active ? '启用' : '停用'}</span>`,
    teacher.invitation_accepted_at ? '<span class="status paid">已激活</span>' : teacher.invitation_sent_at ? '<span class="status pending">已发送，待激活</span>' : teacher.profile_id ? '<span class="status paid">已绑定账号</span>' : '<span class="status pending">未发送</span>',
    `<div class="admin-actions"><button class="button secondary compact-action" data-teacher-edit="${escapeHtml(teacher.id)}">编辑</button><button class="button secondary compact-action" data-teacher-invite="${escapeHtml(teacher.id)}" ${!teacher.active || !teacher.email?.trim() || !teacher.phone?.trim() || Date.now()-Date.parse(teacher.invitation_requested_at || '1970-01-01') < 60000 ? 'disabled' : ''}>${teacher.invitation_sent_at || teacher.invitation_accepted_at ? '重新发送邀请' : '发送邀请'}</button></div>`
  ])
  return `${head('TEACHERS', '老师管理', '创建老师资料，并在课程管理中把老师分配到课程。', '<button class="button primary" data-teacher-new>＋ 新增老师</button>')}
    <section class="card table-card"><div class="section-title"><div><h2>老师列表</h2><p>${S.teachers.length} 位老师 · 保存资料后可手动发送邀请，老师用该邮箱激活。已有家长账号可共用。</p><p>可重复发送，每次至少间隔 1 分钟；重新发送后请使用最新邮件中的链接。</p></div></div>${table(rows, ['老师全名', '家长端显示名', '邮箱', '电话', '微信', '账号绑定', '负责课程', '状态', '邀请', '操作'])}</section>`
}

function termsPage() {
  const terms = availableTerms()
  const rows = terms.map((term) => [
    term.name || `${term.year} ${seasonLabel(term.season)}`,
    String(term.year || ''),
    seasonLabel(term.season),
    `${term.starts_on || term.startsOn || ''} - ${term.ends_on || term.endsOn || ''}`,
    String(term.billing_months || term.billingMonths || 4.5),
    `<span class="status ${(term.status || 'active') === 'active' ? 'paid' : 'pending'}">${statusLabel(term.status || 'active')}</span>`,
    term.application_open ?? term.applicationOpen ? '<span class="status paid">已开放</span>' : '<span class="status pending">已关闭</span>',
    `<div class="admin-actions"><button class="button secondary compact-action" data-term-edit="${term.id}">编辑</button>${(term.status || 'active') === 'active' ? '<span class="pill">当前</span>' : `<button class="button primary compact-action" data-term-active="${term.id}">设为当前</button>`}</div>`
  ])
  return `${head('TERMS', '学期管理', '先创建学期，再在课程管理里把课程放到对应学期。', '<button class="button primary" data-term-new>＋ 新增学期</button>')}
    <section class="card table-card"><div class="section-title"><div><h2>学期列表</h2><p>${terms.length} 个学期 · 计费月数用于整学期金额计算；家长付款由账单公开和付款版本控制。</p></div></div>${table(rows, ['学期', '年份', '季节', '日期', '月数', '状态', '报名', '操作'])}</section>`
}

function compactCourse(course) {
  const visual = courseVisual(course)
  return `<div class="compact-course"><div class="course-symbol ${visual.color}">${visual.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>◷ ${courseDisplayTime(course)}</span><small>${escapeHtml(courseTeacherName(course))}</small></div><b>›</b></div>`
}

function rosterPage() {
  const enrollments = teacherEnrollments()
  const rows = enrollments.map((enrollment) => [enrollment.student, gradeLabel(enrollment.grade), courseDisplayTitle(courseById(enrollment.courseId)) || enrollment.courseTitle, enrollment.school, enrollment.allergies, emergencyContactSummary(S.students.find(child=>child.id===enrollment.studentId) || {}), '<span class="status paid">正式报名</span>'])
  return `${head('CLASS ROSTER', '班级名单', '老师端只显示自己负责课程里的正式报名学生。')}<section class="card"><div class="section-title"><div><h2>学生名单</h2><p>${rosterStudentCount(enrollments)} 名学生 · ${rows.length} 条课程报名</p></div></div>${rows.length ? table(rows, ['学生', '年级', '课程', '学校', '过敏信息', '紧急联系人', '状态']) : '<p class="muted">暂无正式报名学生。管理员确认收款并完成入班后，名单会显示在这里。</p>'}</section>`
}

function adminCourseCapacityPanel() {
  const term=S.terms.find(item=>item.status==='active')
  const currentCourses=term ? courses.filter(course=>course.termId===term.id && !courseIsDeleted(course) && !isCamp(course) && course.cat!=='课后班') : []
  const rows=currentCourses.map(course=>{
    const {enrolled,capacity}=courseCapacity(course,S.applications,S.enrollments)
    const percent=capacity ? Math.min(100,enrolled/capacity*100) : 0
    return `<div class="capacity-row" data-capacity-course="${escapeHtml(course.id)}"><div><strong>${escapeHtml(courseDisplayTitle(course))}</strong><small>${enrolled} / ${capacity}</small></div><div><span style="width:${percent}%"></span></div></div>`
  }).join('')
  return `<div class="card capacity"><div class="section-title"><div><h2>课程容量</h2><p>${term ? escapeHtml(termDisplayName(term))+' · 正式报名人数 / 课程容量' : '尚未设置当前学期'}</p></div><button class="text-button" data-page="courses">管理</button></div><div class="capacity-course-list" tabindex="0" role="region" aria-label="当前学期课程容量，可上下滚动">${rows || '<p class="muted">当前学期暂无普通课程。</p>'}</div></div>`
}

function adminRecentApplicationsPanel() {
  const term=S.terms.find(item=>item.status==='active')
  const recent=term ? S.applications.filter(app=>!app.supersededAt && app.termId===term.id).sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)) : []
  const pages=Math.max(1,Math.ceil(recent.length/12))
  S.adminRecentApplicationPage=Math.max(0,Math.min(S.adminRecentApplicationPage,pages-1))
  const page=S.adminRecentApplicationPage
  return `<section class="card table-card admin-recent-applications"><div class="section-title"><div><h2>最近申请</h2><p>${term ? escapeHtml(termDisplayName(term))+' · 最新申请在前' : '尚未设置当前学期'}</p></div><button class="text-button" data-page="applications">查看全部 ›</button></div>${recent.length ? applicationAdminTable(recent.slice(page*12,page*12+12)) : '<p class="muted">当前学期暂无课程申请。</p>'}<div class="admin-recent-pagination"><button class="button secondary" data-recent-application-page="${page-1}" ${page===0?'disabled':''}>上一页</button><span>第 ${page+1} / ${pages} 页 · 共 ${recent.length} 条 · 每页最多 12 条</span><button class="button secondary" data-recent-application-page="${page+1}" ${page>=pages-1?'disabled':''}>下一页</button></div></section>`
}

function bindAdminOverviewDimensions() {
  adminOverviewObserver?.disconnect()
  adminOverviewObserver=null
  const panels=$('.admin-overview-panels'),chart=panels?.querySelector('.enrollment-chart'),capacity=panels?.querySelector('.capacity')
  if(!panels || !chart || !capacity) return
  const update=()=>{
    const sideBySide=getComputedStyle(panels).gridTemplateColumns.trim().split(/\s+/).length>1
    capacity.style.setProperty('--capacity-panel-height',sideBySide ? `${Math.ceil(chart.getBoundingClientRect().height*1.5)}px` : '360px')
  }
  update()
  adminOverviewObserver=new ResizeObserver(update)
  adminOverviewObserver.observe(chart)
  adminOverviewObserver.observe(panels)
}

function adminPage() {
  const apps = filteredApplications()
  const activeApps = apps.filter((app) => !['withdrawn', 'declined'].includes(app.status))
  const submitted = activeApps.length
  const accepted = activeApps.filter((app) => ['accepted', 'payment_open', 'invoiced', 'paid', 'enrolled'].includes(app.status)).length
  const paymentOpen = activeApps.filter(canParentPay).length
  const enrolled = apps.filter((app) => app.status === 'enrolled').length
  return `${head('ADMIN DASHBOARD', '招生与运营总览', '审核申请、管理账单，并确认报名。', '<button class="button primary" data-page="applications">处理申请</button>')}
    ${termSelector()}
    ${registrationSettingsPanel()}
    <div class="stat-grid admin-stats">${stat('审', '已提交', String(submitted), '总有效申请', 'gold')}${stat('✓', '已通过', String(accepted), '已通过及之后', 'green')}${stat('$', '待付款', String(paymentOpen), '已公开并用于付款', 'rust')}${stat('人', '已入班', String(enrolled), '正式报名', 'blue')}</div>
    <section class="two-col admin-overview-panels"><div class="card enrollment-chart"><div class="section-title"><div><h2>申请状态</h2><p>当前招生漏斗</p></div><span class="pill">状态</span></div>${statusCountTimeline({ submitted, accepted, paymentOpen, enrolled })}</div>${adminCourseCapacityPanel()}</section>
    ${adminRecentApplicationsPanel()}`
}

function schoolParentInvitationsPage() {
  if(S.role!=='admin')return '<p>只有管理员可以管理注册邀请。</p>'
  const result=schoolInvitationPage(S.schoolParentInvitations,{query:S.schoolInvitationQuery,state:S.schoolInvitationState,page:S.schoolInvitationPage})
  S.schoolInvitationPage=result.page
  const busy=S.schoolInvitationBusy?'disabled':''
  const time=value=>value?new Date(value).toLocaleString('zh-CN'):'—'
  const rows=result.rows.map(item=>[
    escapeHtml(item.full_name || '待家长填写'),escapeHtml(item.email),
    `<span class="status ${item.state==='activated'?'paid':'pending'}">${schoolInvitationStates[item.state] || '待邀请'}</span>${item.last_error?'<small class="school-invitation-error">最近一次发送失败，请重试。</small>':''}`,
    `${time(item.sent_at)}${item.sent_at?`<small class="muted">已发送 ${Number(item.send_count) || 0} 次</small>`:''}`,time(item.accepted_at),
    item.state==='activated'?'<span class="muted">已完成激活</span>':`<button class="button secondary compact-action" type="button" data-send-school-invitation="${escapeHtml(item.id)}" ${busy}>${item.sent_at?'重新发送':'发送邀请'}</button>`
  ])
  return `${head('PARENT INVITATIONS','家长注册邀请','邀请家长验证邮箱并设置密码；有效邀请不受公开注册开关限制，不会授予学生共享权限。')}
    <section class="card school-invitation-create"><h2>新增注册邀请</h2><form class="auth-form" id="school-invitation-form"><label>家长邮箱<input class="field-input" id="school-invitation-email" type="email" required maxlength="254" autocomplete="off" ${busy}></label><div class="school-invitation-actions"><button class="button secondary" type="submit" value="draft" ${busy}>加入待邀请</button><button class="button primary" type="submit" value="send" ${busy}>添加并发送邀请</button></div></form><p class="tiny">加入待邀请不会发邮件。已有账号继续使用原密码或 Google 登录；未设置密码的家长会在邀请页面设置两次密码，登录后补全资料。邀请页面有效期为 7 天，邮箱验证链接按邮件提示的有效期使用。</p></section>
    <section class="card table-card"><div class="section-title"><div><h2>注册邀请列表</h2><p>${result.total} 位家长${S.schoolInvitationBusy?' · 正在处理，请勿重复点击':''}</p></div><button class="button secondary" type="button" data-refresh-school-invitations ${busy}>刷新列表</button></div>
    <form id="school-invitation-search" class="school-invitation-controls"><label>搜索姓名或邮箱<input class="field-input" id="school-invitation-query" value="${escapeHtml(S.schoolInvitationQuery)}"></label><label>邀请状态<select class="field-input" id="school-invitation-state"><option value="">全部状态</option>${Object.entries(schoolInvitationStates).map(([key,label])=>`<option value="${key}" ${S.schoolInvitationState===key?'selected':''}>${label}</option>`).join('')}</select></label><button class="button secondary" type="submit">搜索</button></form>
    ${S.schoolParentInvitationError?`<p class="school-invitation-error" role="alert">${escapeHtml(S.schoolParentInvitationError)}</p>`:''}
    ${rows.length?table(rows,['家长姓名','邮箱','状态','最近发送','激活时间','操作']):'<p class="muted">暂无符合条件的注册邀请。</p>'}
    <div class="school-invitation-pagination"><button class="button secondary compact-action" data-school-invitation-page="${result.page-1}" ${result.page===0?'disabled':''}>上一页</button><span>第 ${result.page+1} / ${result.pages} 页 · 每页最多 10 位</span><button class="button secondary compact-action" data-school-invitation-page="${result.page+1}" ${result.page+1>=result.pages?'disabled':''}>下一页</button></div></section>`
}

async function performSchoolInvitation(action) {
  if(S.schoolInvitationBusy)return
  S.schoolInvitationBusy=true;S.schoolParentInvitationError='';render()
  try{await action();if(isProductionConnected)await refreshRemoteData()}
  catch(error){S.schoolParentInvitationError=errorLabel(error.message)}
  finally{S.schoolInvitationBusy=false;render()}
}

async function handleSchoolInvitationSubmit(event) {
  event.preventDefault()
  const email=$('#school-invitation-email')?.value.trim().toLowerCase(),send=event.submitter?.value==='send'
  if(!email || S.schoolInvitationBusy)return
  if(send && !window.confirm(`向 ${email} 发送家长注册邀请邮件？`))return
  await performSchoolInvitation(async()=>{
    let id
    if(isProductionConnected)id=await addSchoolParentInvitation(email)
    else {
      let item=S.schoolParentInvitations.find(item=>item.email===email)
      if(!item){item={id:crypto.randomUUID(),email,full_name:'',state:'pending',send_count:0};S.schoolParentInvitations.unshift(item)}
      id=item.id
    }
    if(send){
      if(isProductionConnected)await sendSchoolParentInvitation(id)
      else Object.assign(S.schoolParentInvitations.find(item=>item.id===id),{state:'sent',sent_at:new Date().toISOString(),send_count:1})
      toast(isProductionConnected?'注册邀请已发送':'本地演示：邀请状态已更新，没有发送邮件')
    }else toast('已加入待邀请列表，尚未发送邮件')
  })
}

function registrationSettingsPanel() {
  return `<section class="card registration-settings"><div class="section-title"><div><h2>新账号注册</h2><p>控制邮箱和 Google 首次注册；已有账号登录和有效邀请不受影响。</p><button class="text-button" data-page="school-invitations">管理家长注册邀请 ›</button></div><span class="pill ${S.registrationSettings.open ? 'green' : 'gold'}">${S.registrationSettings.open===null?'状态暂不可用':S.registrationSettings.open?'已开放':'已关闭'}</span></div><form id="registration-settings-form"><label class="checkbox-label"><input id="registration-open" type="checkbox" ${S.registrationSettings.open?'checked':''} ${S.registrationSettings.open===null || S.registrationSaving?'disabled':''}>开放新账号注册</label><p class="tiny">关闭时显示：${registrationClosedMessage}</p>${config.environment==='qa'?`<p class="tiny">${S.qaRegistrationReady?'QA 验证邮件已就绪；普通注册限测试名单邮箱，有效邀请可直接接受。':'QA 验证邮件尚未就绪，注册页可预览，暂不能发送验证邮件。'}Google 登录仍未在 QA 开放。</p>`:''}${S.registrationError?`<p role="alert">${escapeHtml(S.registrationError)}</p>`:''}<button class="button secondary" type="submit" ${S.registrationSettings.open===null || S.registrationSaving?'disabled':''}>${S.registrationSaving?'保存中…':'保存注册设置'}</button></form></section>`
}

function applicationsPage() {
  const views=[['children','按学生管理'],['courses','按课程管理'],['transport','校车管理']]
  const content=S.adminApplicationView==='courses' ? adminCourseApplicationsPanel() : S.adminApplicationView==='transport' ? adminTransportApplicationsPanel() : adminChildApplicationsPanel()
  return `${head('APPLICATIONS', '申请管理', '审核申请、管理账单、确认报名，并办理退课。')}
    ${termSelector()}
    <div class="stat-grid admin-stats">${stat('审', '课程申请', String(filteredApplications().length), '课程 / 开放日 / 付款', 'gold')}${stat('车', '校车申请', String(adminTransportRequests(false).length), '放学校车服务', 'blue')}${stat('学', '学生档案', String(S.students.length), '家长已添加学生', 'green')}${stat('$', '待付款', String(S.invoices.filter(invoice=>invoicePaymentEnabled(invoice,S.invoiceVersions)).length), '已有公开的付款账单', 'rust')}</div>
    <div class="application-view-switch" role="group" aria-label="申请管理方式">${views.map(([value,label])=>`<button type="button" class="button ${S.adminApplicationView===value ? 'primary' : 'secondary'}" data-application-view="${value}" aria-pressed="${S.adminApplicationView===value}">${label}</button>`).join('')}</div>
    <div id="application-management-panel">${content}</div>`
}

function adminChildPendingCount(group) {
  return group.apps.filter(app=>['submitted','under_review','accepted','waitlisted','payment_open','invoiced','paid'].includes(app.status)).length
    + group.transports.filter(request=>['pending','waitlisted'].includes(request.status) || (['approved','active'].includes(request.status) && !transportRequestPaid(request))).length
}

function adminChildApplicationsPanel() {
  const groups=adminChildApplicationGroups({includeDeleted:S.adminShowDeletedStudents}).map(group=>({...group,pendingCount:adminChildPendingCount(group)}))
  const page=childApplicationPage(groups,{query:S.adminChildSearch,pendingOnly:S.adminChildPendingOnly,page:S.adminChildPage})
  S.adminChildPage=page.page
  const pagination=`<div class="admin-actions admin-child-pagination"><button class="button secondary" type="button" data-admin-child-page="previous" ${page.page===0 ? 'disabled' : ''}>上一页</button><span>第 ${page.page+1} / ${page.pages} 页 · 共 ${page.total} 人</span><button class="button secondary" type="button" data-admin-child-page="next" ${page.page>=page.pages-1 ? 'disabled' : ''}>下一页</button></div>`
  if(!page.items.length) S.adminChildKey=''
  return `<section class="card table-card"><div class="section-title"><div><h2>按学生管理</h2><p>${page.total} 名学生 · 每页最多 5 人</p></div></div><div class="admin-child-filters"><label class="field-label">搜索学生姓名或学号<input class="field-input" type="search" id="admin-child-search" value="${escapeHtml(S.adminChildSearch)}" placeholder="输入学生姓名或学号"></label><div class="admin-child-checkboxes"><label class="deleted-course-toggle"><input type="checkbox" id="admin-child-pending-only" ${S.adminChildPendingOnly ? 'checked' : ''}>仅显示待处理</label><label class="deleted-course-toggle"><input type="checkbox" id="show-deleted-students" ${S.adminShowDeletedStudents ? 'checked' : ''}>显示已删除学生</label></div></div>${page.items.length ? adminChildApplicationQueue(page.items,pagination) : '<p class="muted">没有符合搜索或筛选条件的学生。</p>'+pagination}</section>`
}

function adminCourseApplicationsPanel(camp=false) {
  const selectionKey=camp ? 'adminCampApplicationCourseId' : 'adminApplicationCourseId'
  const groups=new Map()
  filteredApplications().forEach(app=>{
    const ids=app.courseIds?.length ? app.courseIds : ['unassigned']
    ids.forEach(id=>{
      if(isCamp(courseById(id))!==camp) return
      if(!groups.has(id)) groups.set(id,{course:courseById(id) || {id,title:'课程信息待补充',eligibleGrades:[]},apps:[]})
      groups.get(id).apps.push(app)
    })
  })
  const comparator=createCourseComparator([...groups.values()].map(group=>group.course),{sort:'default',titleOf:courseDisplayTitle,gradesOf:courseEligibleGrades})
  const sorted=[...groups.values()].sort((a,b)=>comparator(a.course,b.course))
  if(!groups.has(S[selectionKey])) S[selectionKey]=sorted[0]?.course.id || ''
  const selected=groups.get(S[selectionKey])
  const list=sorted.map(({course,apps})=>adminRequestGroupRow({
    key:course.id,kind:camp ? 'camp' : 'course',selected:S[selectionKey]===course.id,title:courseDisplayTitle(course),
    subtitle:S.terms.find(term=>term.id===course.termId)?.name || '学期待确认',
    counts:[[apps.length,'申请'],[apps.filter(app=>['submitted','under_review'].includes(app.status)).length,'待审核'],[apps.filter(app=>app.status==='waitlisted').length,'候补']]
  })).join('')
  return `<section class="card table-card"><div class="section-title"><div><h2>${camp ? '营队申请管理' : '按课程管理'}</h2><p>${sorted.length} ${camp ? '个营队' : '门课程'} · 点击清单查看申请，点击学生姓名查看学生详情。</p></div></div>${list ? `<div class="admin-child-compact-list admin-request-group-list">${list}</div>` : `<p class="muted">所选学期暂无${camp ? '营队' : '课程'}申请。</p>`}${selected ? `<article class="admin-child-card admin-child-detail" data-application-course="${escapeHtml(selected.course.id)}"><div class="section-title"><div><h3>${escapeHtml(courseDisplayTitle(selected.course))}</h3><p>${selected.apps.length} 条申请</p></div>${courseIsDeleted(selected.course) ? '<span class="status pending">已删除</span>' : ''}</div>${applicationAdminTable(selected.apps)}</article>` : ''}</section>`
}

function adminRequestGroupRow({key,kind,selected,title,subtitle,counts}) {
  return `<button type="button" class="admin-child-row admin-request-group-row ${selected ? 'active' : ''}" data-request-group="${escapeHtml(key)}" data-request-group-kind="${kind}" aria-pressed="${selected}"><span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(subtitle)}</small></span>${counts.map(([count,label])=>`<span><b>${count}</b><small>${label}</small></span>`).join('')}<i>${selected ? '正在查看' : '查看 ›'}</i></button>`
}

function adminStudentLink(key,name) {
  return key ? `<button type="button" class="admin-student-link" data-admin-student-open="${escapeHtml(key)}" aria-label="查看${escapeHtml(name)}的学生详情">${escapeHtml(name)}</button>` : escapeHtml(name)
}

function openAdminStudent(key) {
  if(S.role!=='admin') return
  const groups=adminChildApplicationGroups({includeDeleted:true})
  const target=groups.find(group=>group.key===key || group.studentId===key)
  if(!target){toast('找不到此学生，请刷新后重试');return}
  S.page='applications';S.adminApplicationView='children';S.adminChildSearch=''
  if(isDeletedChild(target.studentId)) S.adminShowDeletedStudents=true
  if(!adminChildPendingCount(target)) S.adminChildPendingOnly=false
  const visible=groups.filter(group=>(S.adminShowDeletedStudents || !isDeletedChild(group.studentId)) && (!S.adminChildPendingOnly || adminChildPendingCount(group)>0))
  S.adminChildPage=Math.max(0,Math.floor(visible.findIndex(group=>group.key===target.key)/5))
  S.adminChildKey=target.key
  render()
  const detail=$('.admin-child-detail')
  detail?.setAttribute('tabindex','-1');detail?.focus({preventScroll:true});detail?.scrollIntoView({behavior:'smooth',block:'start'})
}

function adminChildApplicationGroups({ includeDeleted = true } = {}) {
  const groups = new Map()
  const ensure = (key, seed = {}) => {
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        studentId: seed.studentId || '',
        studentNumber: seed.studentNumber || '',
        student: seed.student || '学生姓名待填',
        parentId: seed.parentId || '',
        parent: seed.parent || '家长待填',
        grade: seed.grade || '',
        school: seed.school || '',
        apps: [],
        transports: []
      })
    }
    const group = groups.get(key)
    ;['studentId', 'studentNumber', 'student', 'parentId', 'parent', 'grade', 'school'].forEach((field) => {
      if (!group[field] && seed[field]) group[field] = seed[field]
    })
    return group
  }
  S.students.forEach((student) => {
    const parent = S.profiles?.find((profile) => profile.id === student.parentId)
    ensure(student.id, {
      studentId: student.id,
      studentNumber: student.studentNumber,
      student: student.name,
      parentId: student.parentId,
      parent: parent?.full_name || parent?.email || '',
      grade: student.grade,
      school: student.school
    })
  })
  filteredApplications().forEach((app) => {
    const key = app.studentId || `app:${app.student}:${app.parent}`
    ensure(key, {
      studentId: app.studentId,
      student: app.student,
      parentId: app.parentId,
      parent: app.parent,
      grade: app.grade,
      school: app.school
    }).apps.push(app)
  })
  adminTransportRequests(false).forEach((request) => {
    const key = request.studentId || `transport:${request.student}:${request.parent}`
    ensure(key, {
      studentId: request.studentId,
      student: request.student,
      parentId: request.parentId,
      parent: request.parent,
      school: request.schoolName
    }).transports.push(request)
  })
  return [...groups.values()]
    .filter(group => includeDeleted || !isDeletedChild(group.studentId))
    .sort((a, b) => (a.student || '').localeCompare(b.student || '') || (a.parent || '').localeCompare(b.parent || ''))
}

function adminChildApplicationQueue(groups = adminChildApplicationGroups({ includeDeleted: S.adminShowDeletedStudents }), pagination='') {
  if (!groups.some((group) => group.key === S.adminChildKey)) S.adminChildKey = groups[0]?.key || ''
  if (!groups.length) return '<p class="muted">暂无学生档案或申请。</p>'
  const selectedGroup = groups.find((group) => group.key === S.adminChildKey)
  const rows = groups.map(adminChildSummaryRow).join('')
  return `<div class="admin-child-compact-list">${rows}</div>${pagination}${selectedGroup ? adminChildDetailPanel(selectedGroup) : ''}`
}

function adminStudentReviewStatus(studentId) {
  const term = S.terms.find(item => item.id === S.termFilter) || currentReviewTerm()
  const record = (S.adminReviewOverview.reviews || []).find(item => item.student_id === studentId && item.term_id === term?.id)
  const label = S.adminReviewError ? '状态读取失败' : isDeletedChild(studentId) ? '已删除' : !term ? '暂无当前学期' : record?.is_current ? '已确认' : record ? '资料已变更，待重新确认' : '未确认'
  return {term,record,label,klass:record?.is_current && !isDeletedChild(studentId) ? 'paid' : 'pending'}
}

const studentStampActor = stamp => [stamp?.actor_name || stamp?.reviewer_name || '—',stamp?.actor_email || stamp?.reviewer_email || ''].filter(Boolean).map(escapeHtml).join(' · ')

function adminStudentReviewPanel(studentId) {
  const {term,record,label,klass} = adminStudentReviewStatus(studentId)
  if(S.adminReviewError) return `<section class="admin-child-section student-review-summary" role="alert">${escapeHtml(errorLabel(S.adminReviewError))}</section>`
  const lastUpdate=(S.adminReviewOverview.latest_updates || []).find(item => item.student_id === studentId)
  return `<section class="admin-child-section student-review-summary"><strong>资料确认 · ${escapeHtml(term ? termDisplayName(term) : '暂无当前学期')}</strong><p><span class="status ${klass}">${escapeHtml(label)}</span></p>${record ? `<p>${record.is_current ? '确认家长' : '上次确认家长'}：${studentStampActor(record)}</p><p>${record.is_current ? '确认时间' : '上次确认时间'}：${formatStudentStampTime(record.reviewed_at)}（美国中部时间）${record.is_imported ? ' · 历史确认记录' : ''}</p>` : '<p class="muted">尚无本学期资料确认记录。</p>'}${lastUpdate ? `<p>最近资料更新：${formatStudentStampTime(lastUpdate.occurred_at)} · ${studentStampActor(lastUpdate)}</p>` : '<p class="muted">尚无启用操作记录后的资料更新。</p>'}</section>`
}

function adminStudentStampPanel(studentId) {
  if(!studentId) return ''
  const cache=S.studentStampCache[studentId]
  const currentPage=cache?.page || 0
  const rows=(cache?.items || []).slice(currentPage*5,currentPage*5+5).map(stamp => [formatStudentStampTime(stamp.occurred_at),escapeHtml(studentStampLabels[stamp.event_type] || '资料操作'),studentStampActor(stamp),escapeHtml(stamp.event_type === 'term_reviewed' || stamp.event_type === 'review_imported' ? termDisplayName(S.terms.find(term=>term.id===stamp.term_id) || {name:'对应学期'}) : stamp.event_type==='baseline' ? '启用记录时的既有资料；不代表历史修改人' : studentStampChanges(stamp.changed_fields))])
  const hasNext=Boolean(cache?.hasMore || (cache?.items.length || 0)>(currentPage+1)*5)
  return `<section class="student-audit-log" data-student-audit="${escapeHtml(studentId)}"><h4>资料更新与确认记录</h4><p class="muted tiny">最新记录在前，每页最多 5 条。时间按美国中部时间显示；启用记录之前的修改人无法追溯。</p>${cache?.error ? `<p role="alert">${escapeHtml(cache.error)}</p>` : ''}${rows.length ? table(rows,['时间（美国中部）','操作','操作人','更新内容／学期']) : `<p class="muted">${cache?.loaded ? '暂无记录。' : '正在读取记录…'}</p>`}<div class="admin-actions"><button class="button secondary" type="button" data-student-stamp-page="${escapeHtml(studentId)}" data-direction="previous" ${!currentPage || cache?.loading ? 'disabled' : ''}>上一页</button><span>第 ${currentPage+1} 页</span><button class="button secondary" type="button" data-student-stamp-page="${escapeHtml(studentId)}" data-direction="next" ${!hasNext || cache?.loading ? 'disabled' : ''}>${cache?.loading ? '读取中…' : '下一页'}</button>${cache?.error ? `<button class="button secondary" type="button" data-student-stamps="${escapeHtml(studentId)}">重新读取</button>` : ''}</div></section>`
}

async function loadAdminStudentStamps(studentId,more=false) {
  if(S.role !== 'admin' || !studentId) return
  const previous=S.studentStampCache[studentId]
  if(previous?.loading || (previous?.loaded && !more)) return
  const cache=previous || {items:[],loaded:false,hasMore:false,page:0}
  S.studentStampCache[studentId]=cache;cache.loading=true;cache.error=''
  try {
    const before=more ? cache.items.at(-1)?.id : null
    const page=await (isProductionConnected ? loadStudentProfileStamps(studentId,before) : Promise.resolve(S.studentAuditRecords.filter(item=>item.student_id===studentId && (before==null || Number(item.id)<Number(before))).sort((a,b)=>Number(b.id)-Number(a.id)).slice(0,6)))
    const nextPage=more ? Math.floor(cache.items.length/5) : 0
    cache.items=[...(more ? cache.items : []),...page.slice(0,5)]
    if(page.length) cache.page=nextPage
    cache.hasMore=page.length>5;cache.loaded=true
  } catch(error) {cache.error='操作记录暂时无法读取，请重试。';cache.loaded=false}
  finally {
    cache.loading=false
    if(S.role==='admin' && ['applications','enrollments'].includes(S.page) && S.adminChildKey===studentId && S.studentStampCache[studentId]===cache) render()
  }
}

function adminChildSummaryRow(group) {
  const invoices = uniqueInvoicesForChild(group)
  const openItems = adminChildPendingCount(group)
  const paid = invoices.filter((invoice) => invoice.status === 'paid' || (invoice.paid || 0) >= (invoice.total || 0)).length
  const due = invoices.reduce((sum, invoice) => sum + Math.max(0, (invoice.total || 0) - (invoice.paid || 0)), 0)
  const statusText = group.apps.length
    ? [...new Set(group.apps.map((app) => adminStatusLabel(app)[0]))].join(' / ')
    : group.transports.length ? '校车申请' : '无申请'
  return `<button class="admin-child-row ${S.adminChildKey === group.key ? 'active' : ''}" data-admin-child="${group.key}">
    <span><strong>${escapeHtml(group.student)}</strong><small class="student-number">学号：${escapeHtml(group.studentNumber || '待分配')}</small><small>${group.parent} · ${gradeLabel(group.grade) || '年级待填'} · ${group.school || '学校待填'}</small>${group.chineseLevels?.length?`<small>中文年级：${group.chineseLevels.map(level=>escapeHtml(chineseLevelLabel(level))).join('、')}</small>`:''}<small>资料：${escapeHtml(adminStudentReviewStatus(group.studentId).label)}</small></span>
    <span><b>${group.apps.length}</b><small>课程</small></span>
    <span class="admin-transport-schools"><b>${escapeHtml(transportSchoolNames(group.transports))}</b><small>校车学校</small></span>
    <span><b>${openItems}</b><small>待处理</small></span>
    <span><b>${paid}/${invoices.length}</b><small>账单已付</small></span>
    <span><b>${usd(due)}</b><small>余额</small></span>
    <span class="status pending">${statusText}</span>
    <i>${S.adminChildKey === group.key ? '正在处理' : '处理 ›'}</i>
  </button>`
}

function adminChildDetailPanel(group) {
  const billingGroups = combinedBillingGroups()
  const draftInvoices = billingGroups.filter((item) => (item.studentId === group.studentId || (!item.studentId && item.student === group.student)) && (S.termFilter==='all' || item.termId===S.termFilter))
  const invoices = uniqueInvoicesForChild(group)
  const student = S.students.find((item) => item.id === group.studentId)
  return `<article class="admin-child-card admin-child-detail">
      <div class="admin-child-head">
        <div><h3>${escapeHtml(group.student)}</h3><p class="student-number">学号：${escapeHtml(student?.studentNumber || '待分配')}</p><p>${group.parent} · ${gradeLabel(student?.grade || group.grade) || '年级待填'} · ${student?.school || group.school || '学校待填'}</p></div>
        <span class="pill">${group.apps.length} 课程 · 校车：${escapeHtml(transportSchoolNames(group.transports))}</span>
      </div>
      <div class="admin-child-grid">
        ${adminStudentReviewPanel(group.studentId)}
        <div class="admin-child-section"><strong>紧急联系与健康信息</strong>${student ? `<p>紧急联系人：${emergencyContactSummary(student)}</p><p>儿医：${escapeHtml(student.pediatrician || '未填写')} · ${escapeHtml(student.pediatricianPhone || '未填写')}</p><p>过敏：${escapeHtml(student.allergies || '未填写')}</p><p>注意事项：${escapeHtml(student.notes || '无')}</p>` : '<p class="muted">暂未找到学生档案。</p>'}</div>
        <div class="admin-child-section"><div class="section-title"><strong>课程申请</strong>${!isDeletedChild(group.studentId) ? `<button class="button secondary compact-action" data-admin-course-add="${group.studentId}">添加课程</button>` : ''}</div>${group.apps.length ? group.apps.map(adminChildCourseItem).join('') : '<p class="muted">暂无课程申请。</p>'}</div>
        <div class="admin-child-section"><strong>校车申请</strong>${group.transports.length ? group.transports.map(adminChildTransportItem).join('') : '<p class="muted">暂无校车申请。</p>'}</div>
      </div>
      ${student ? `<div class="admin-child-section"><label class="admin-note-field">管理员专用备注（仅管理员可见）<textarea data-student-admin-note="${student.id}" placeholder="导入说明、学校内部沟通记录等">${escapeHtml(student.adminNotes || '')}</textarea></label><button class="button secondary compact-action" data-save-student-admin-note="${student.id}">保存管理员备注</button></div>` : ''}
      ${adminStudentStampPanel(group.studentId)}
      <div class="admin-child-billing">
        <div class="admin-child-invoice-list"><strong>账单</strong>${invoices.length?invoices.map(adminChildInvoiceEntry).join(''):'<span>暂无账单</span>'}</div>
        <div class="admin-actions">${draftInvoices.map((invoiceGroup) => `<button class="button primary compact-action" data-combined-invoice="${invoiceGroup.key}">预览合并账单</button>`).join('')}</div>
      </div>
    </article>`
}

function adminChildInvoiceEntry(invoice) {
  const versions=S.invoiceVersions.filter(version=>version.invoiceId===invoice.id && !version.deletedAt)
  const published=versions.filter(version=>version.isPublished).length
  const payment=versions.find(version=>version.id===invoice.paymentVersionId)
  const term=S.terms.find(term=>term.id===invoice.termId)
  return `<article class="admin-child-invoice-entry" data-student-invoice="${escapeHtml(invoice.id)}"><div class="admin-child-invoice-description"><b>${escapeHtml(invoiceDisplayNumber(invoice))}</b><span>${escapeHtml(invoicePeriodLabel(invoice))}${term?' · '+escapeHtml(termDisplayName(term)):''} · ${usd(invoice.total || 0)} · ${escapeHtml(invoiceWorkflowStatus(invoice))}</span><span>${versions.length} 个版本 · ${published} 个家长可见 · ${payment?'付款版本 V'+String(payment.versionNumber).padStart(2,'0'):'尚未指定付款版本'}</span></div><div class="admin-actions"><button class="button secondary compact-action" data-invoice="${escapeHtml(invoice.id)}">查看账单</button>${invoice.status!=='void'?`<button class="button secondary compact-action" data-invoice-edit="${escapeHtml(invoice.id)}">编辑并生成新版本</button>`:''}<button class="button primary compact-action" data-invoice-versions="${escapeHtml(invoice.id)}">版本／公开／付款</button></div></article>`
}

function adminChildCourseItem(app) {
  const [label, labelClass] = adminStatusLabel(app)
  const coursesText = app.courseIds.map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('、') || '课程待定'
  return `<div class="admin-child-item admin-child-item-notes"><div><b>${coursesText}</b><span>${applicationPaymentPreference(app) || '未选择付款偏好'} · <i class="status ${labelClass}">${label}</i></span><label class="admin-note-field">学校备注<textarea data-admin-note="${app.id}" placeholder="记录面试、缴费、沟通、特殊情况...">${app.adminNotes || ''}</textarea></label></div><div class="admin-child-actions">${adminActions(app)}<button class="button secondary compact-action" data-save-admin-note="${app.id}">保存备注</button></div></div>`
}

function adminChildTransportItem(request) {
  const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending'
  return `<div class="admin-child-item"><div><b>${escapeHtml(request.schoolName || '学校待填')}</b><span>${transportRequestDescription(request)} · <i class="status ${statusClass}">${transportRequestStatusLabel(request)}</i> ${transportPaymentBadge(request)}</span></div>${adminTransportActions(request)}</div>`
}

function adminTransportActions(request) {
  if(isDeletedChild(request.studentId) || request.supersededAt) return ''
  const action=(status,label)=>`<button class="button secondary compact-action" data-transport-action="${request.id}:${status}">${label}</button>`
  const controls=['pending','waitlisted'].includes(request.status)
    ? action('approved','批准')+(request.status==='pending' ? action('waitlisted','设为候补') : '')+action('declined','拒绝')
    : ['approved','active'].includes(request.status) ? `<button class="button danger compact-action" data-transport-cancel="${request.id}">取消座位</button>` : ''
  return controls ? `<div class="admin-actions">${controls}</div>` : ''
}

function uniqueInvoicesForChild(group) {
  const invoiceMap = new Map()
  availableInvoices().filter(invoice=>invoice.studentId===group.studentId && (S.termFilter==='all' || invoice.termId===S.termFilter)).forEach(invoice=>invoiceMap.set(invoice.id,invoice))
  group.apps.map(invoiceForApplication).filter(Boolean).forEach((invoice) => invoiceMap.set(invoice.id, invoice))
  group.transports.map(transportInvoiceForRequest).filter(Boolean).forEach((invoice) => invoiceMap.set(invoice.id, invoice))
  return [...invoiceMap.values()].sort(compareInvoiceTime)
}

function transportPage() {
  if (S.role === 'admin') return adminTransportPage()
  const editableStudents = S.students.filter(student => canEditChild(student.id))
  const selectedTransportStudent = editableStudents.find((student) => student.id === S.transportStudentId) || editableStudents[0]
  const studentOptions = editableStudents.map((student) => `<option value="${student.id}" ${selectedTransportStudent?.id === student.id ? 'selected' : ''}>${student.name} · ${student.school || '学校待填'}</option>`).join('')
  const firstStudent = selectedTransportStudent
  const firstSchool = firstStudent?.school || ''
  const destinations = availableTransportDestinations()
  const existingRequest = currentTransportRequest(firstStudent?.id)
  const selectedDestination = resolveTransportDestination(S.transportDestinations,activeTerm()?.id,firstSchool,existingRequest?.destinationId)
  const firstPrice = selectedDestination ? destinationPriceLabel(selectedDestination) : firstSchool ? transportPriceForSchool(firstSchool) : '请先补全孩子学校'
  return `${head('TRANSPORT', '校车服务申请', '校车服务单独申请，学校确认后会联系你。')}
    <section class="transport-application-layout">
      <form class="card auth-form" id="transport-form">
        <div class="section-title"><div><h2>提交校车申请</h2><p>请选择孩子；学校会自动使用孩子资料里的学校。</p></div></div>
        <label>孩子<select class="field-input" id="transport-student" required>${studentOptions || '<option value="">请先添加孩子</option>'}</select></label>
        <p class="muted tiny">报名新学期校车前，也需核对并保存孩子的本学期资料。</p>
        <label>校车目的地<select class="field-input" id="transport-destination"><option value="">使用孩子资料中的学校</option>${destinations.map((item) => `<option value="${escapeHtml(item.id)}" ${selectedDestination?.id === item.id ? 'selected' : ''}>${escapeHtml(item.school_name)}</option>`).join('')}</select></label>
        <div class="selected-program"><div class="transport-school-logo" id="transport-school-logo">${transportSchoolLogo(firstSchool)}</div><div><strong id="transport-school-summary">${escapeHtml(firstSchool || '学校待填')}</strong><span>默认使用孩子资料中的学校，也可选择上方校车目的地。</span></div></div>
        <div class="demo-payment"><b>$</b><div><strong>校车价格 · ${escapeHtml(termDisplayName())}</strong><span id="transport-price">${firstPrice}</span></div></div>
        ${existingRequest && ['pending','approved','active','waitlisted'].includes(existingRequest.status) ? '<div class="demo-payment" id="transport-existing-notice"><b>!</b><div><strong>已有校车申请</strong><span>这个孩子本学期已有校车申请。如需修改，可重新提交并在弹窗中确认覆盖原申请。</span></div></div>' : ''}
        <label>校车说明<textarea class="demo-textarea" id="transport-note" placeholder="放学接送方式、老师姓名、日期、特殊注意事项...">${escapeHtml(transportPersonalNote(existingRequest))}</textarea></label>
        <fieldset class="seat-choices"><legend>安全座椅类型（三选一，必填）</legend>${['carseat','booster','no_need'].map(value => `<label><input type="radio" name="seat-requirement" value="${value}" ${existingRequest?.seatRequirement === value ? 'checked' : ''} required> ${seatLabel(value)}</label>`).join('')}</fieldset>
        <p class="transport-submit-feedback" id="transport-submit-feedback" role="status" aria-live="polite">${escapeHtml(S.transportFeedback)}</p>
        <button class="button primary wide" type="submit" ${S.transportSubmitting || !firstStudent ? 'disabled' : ''}>${S.transportSubmitting ? '提交中…' : '提交申请'}</button>
      </form>
    </section>`
}

function parentTransportRequests() {
  return S.transportRequests.filter(request=>transportRequestInTerm(request,activeTerm()?.id) && S.students.some(student=>student.id===request.studentId))
}
function parentRequestSummary() {
  const apps=parentApplications(),transports=parentTransportRequests()
  return summarizeParentRequests(apps,transports,canParentPay)
}
function parentRequestHistoryPanel() {
  const rows=S.requestHistoryRecords.map(event=>{
    const item=event.snapshot || {},courseList=item.courses || []
    const kind=event.request_kind==='transport' ? '校车' : courseList.length && courseList.every(course=>course.category==='Camp') ? '营队' : '课程'
    const action=({submitted:'提交申请',withdrawn:'撤回申请',replaced:'原申请存档',baseline:'上线前记录',seat_cancelled:'学校取消座位',course_dropped:'学校办理退课',trial_registered:'试课后确认注册'})[event.event_type] || event.event_type
    const content=event.request_kind==='transport' ? item.school : courseList.map(course=>course.title).join('、')
    return [escapeHtml(formatStudentStampTime(event.occurred_at)),escapeHtml(item.student || S.students.find(child=>child.id===event.student_id)?.name || '孩子档案'),escapeHtml(item.term || S.terms.find(term=>term.id===event.term_id)?.name || ''),kind,action,`${escapeHtml(content || '未记录课程信息')}<br><small>${escapeHtml(event.request_kind==='transport' ? item.status==='cancelled' && item.cancelled_after_payment ? '付款后取消' : transportStatusLabel(item.status) : parentAppLabel(item.status,item.dropped_at)[0])}</small>${item.note ? `<details><summary>申请备注</summary><p class="request-history-note">${escapeHtml(item.note)}</p></details>` : ''}`]
  })
  return `<section class="card table-card request-history-panel" id="parent-request-history"><div class="section-title"><div><h2>申请历史</h2><p>保留每次提交、撤回与替代的记录，时间按学校所在地显示。上线前未记录的操作时间无法追溯。</p></div></div>${S.requestHistoryError ? `<p role="alert">${escapeHtml(errorLabel(S.requestHistoryError))}</p><button class="button secondary" data-request-history-retry>重新读取</button>` : rows.length ? table(rows,['时间','孩子','学期','申请类别','操作','申请内容']) : `<p class="muted">${isProductionConnected && !S.requestHistoryLoaded ? '正在读取历史记录…' : '暂无历史操作记录。'}</p>`}${S.requestHistoryMore ? `<button class="button secondary" data-request-history-more ${S.requestHistoryBusy ? 'disabled' : ''}>${S.requestHistoryBusy ? '正在读取…' : '加载更早记录'}</button>` : ''}</section>`
}
async function readParentRequestHistory(more=false) {
  if(S.requestHistoryBusy) return
  const epoch=S.requestHistoryEpoch,userId=S.user?.id
  S.requestHistoryBusy=true
  try {
    const result=await loadParentRequestHistory(S.students.map(student=>student.id),more ? S.requestHistoryRecords.at(-1)?.id : null)
    if(epoch!==S.requestHistoryEpoch || userId!==S.user?.id) return
    S.requestHistoryRecords=more ? [...S.requestHistoryRecords,...result.records] : result.records
    S.requestHistoryMore=result.hasMore;S.requestHistoryError=''
  } catch(error) {if(epoch===S.requestHistoryEpoch && userId===S.user?.id) S.requestHistoryError='历史记录暂时无法读取，请重试。'}
  finally {if(epoch===S.requestHistoryEpoch && userId===S.user?.id){S.requestHistoryLoaded=true;S.requestHistoryBusy=false;if(S.page==='my-applications')render()}}
}
function recordDemoRequestEvent(kind,request,eventType) {
  const id=Math.max(Date.now(),Number(S.requestHistoryRecords[0]?.id || 0)+1)
  S.requestHistoryRecords.unshift({id,request_kind:kind,request_id:request.id,student_id:request.studentId,term_id:request.termId,event_type:eventType,occurred_at:new Date().toISOString(),snapshot:{student:request.student,term:S.terms.find(term=>term.id===request.termId)?.name,status:request.status,note:request.notes || request.scheduleNote || '',school:request.schoolName,cancelled_after_payment:request.cancelledAfterPayment,dropped_at:request.droppedAt,courses:(request.courseIds || []).map(courseId=>({id:courseId,title:courseDisplayTitle(courseById(courseId)),category:courseById(courseId)?.cat}))}})
}
function parentTransportRequestsPanel(requests=parentTransportRequests()) {
  const rows=requests.map(request=>{
    const statusClass=['approved','active'].includes(request.status) ? 'paid' : 'pending'
    return [escapeHtml(request.student),escapeHtml(request.schoolName),transportRequestDescription(request),`<span class="status ${statusClass}">${transportRequestStatusLabel(request)}</span>`,`<div class="admin-actions"><button class="button secondary" data-parent-withdraw="transport:${request.id}" ${['withdrawn','cancelled'].includes(request.status) ? 'disabled' : ''}>${request.status==='withdrawn' ? '已撤回' : request.status==='cancelled' ? '已取消' : '撤回申请'}</button>${request.status==='withdrawn' && canEditChild(request.studentId) ? `<button class="button primary" data-parent-resubmit="transport:${request.id}">重新申请</button>` : ''}</div>`]
  })
  return `<section class="card table-card" id="parent-transport-requests"><div class="section-title"><div><h2>我的校车申请</h2><p>${escapeHtml(termDisplayName())} · ${requests.length} 条记录</p></div><button class="text-button" data-page="transport">申请校车 ›</button></div>${rows.length ? table(rows,['孩子','学校','说明','状态','操作']) : '<p class="muted">暂无校车申请。</p>'}</section>`
}

function adminTransportPage() {
  return `${head('TRANSPORT', '校车管理', '按学校查看校车需求，并跟踪校车费用付款情况。', '<button class="button primary" data-destination-new>＋ 新增目的地</button>')}
    ${termSelector()}
    <section class="card table-card"><div class="section-title"><div><h2>校车目的地</h2><p>每学期费用必填，每月费用选填。</p></div></div>${S.destinationError ? '<p class="muted">暂时无法读取目的地，请确认数据库更新后重试。</p>' : table(S.transportDestinations.filter((item) => S.termFilter === 'all' || item.term_id === S.termFilter).map((item) => [escapeHtml(item.school_name), escapeHtml(S.terms.find((term) => term.id === item.term_id)?.name || ''), usd(item.semester_fee_cents / 100), item.monthly_fee_cents == null ? '—' : usd(item.monthly_fee_cents / 100)]), ['学校名称', '学期', '费用/每学期', '费用/每月'])}</section>
    ${transportSchoolSummary()}
    ${adminTransportApplicationsPanel()}`
}

function adminTransportApplicationsPanel() {
  const groups=new Map()
  adminTransportRequests(false).forEach(request=>{
    const key=request.schoolName || ''
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(request)
  })
  const schools=[...groups.keys()].sort((a,b)=>a.localeCompare(b))
  if(!groups.has(S.transportSchoolFilter)) S.transportSchoolFilter=schools[0] || ''
  const selected=groups.get(S.transportSchoolFilter)
  const list=schools.map(school=>{
    const requests=groups.get(school)
    return adminRequestGroupRow({key:school,kind:'school',selected:S.transportSchoolFilter===school,title:school || '学校待填',subtitle:'校车申请',counts:[[requests.length,'申请'],[requests.filter(request=>['approved','active'].includes(request.status)).length,'已预留 / 已付款'],[requests.filter(request=>request.status==='waitlisted').length,'候补']]})
  }).join('')
  return `<section class="card table-card"><div class="section-title"><div><h2>校车管理</h2><p>${schools.length} 所学校 · 点击学校查看申请，点击学生姓名查看学生详情。</p></div></div>${list ? `<div class="admin-child-compact-list admin-request-group-list">${list}</div>` : '<p class="muted">所选学期暂无校车申请。</p>'}${selected ? `<article class="admin-child-card admin-child-detail" data-school-requests="${escapeHtml(S.transportSchoolFilter)}"><div class="section-title"><div><h3>${escapeHtml(S.transportSchoolFilter || '学校待填')}</h3><p>${selected.length} 条申请 · 已预留、已付款在前，候补按名次排列</p></div></div>${adminTransportTable(selected)}</article>` : ''}</section>`
}

function transportSchoolSummary() {
  const paidRequests = S.transportRequests.filter(request=>['approved','active'].includes(request.status) && !request.supersededAt && transportRequestPaid(request))
  if (!paidRequests.length) {
    return `<section class="card"><div class="section-title"><div><h2>按学校汇总</h2><p>暂无已完成付款的校车学生</p></div><button class="button secondary" data-transport-xls>导出 XLS</button></div><p class="muted">校车费用付清后，学生会显示在这里。</p></section>`
  }
  const groups = paidRequests.reduce((acc, request) => {
    const school = request.schoolName || '学校待填'
    if (!acc[school]) acc[school] = []
    acc[school].push(request)
    return acc
  }, {})
  const cards = Object.entries(groups)
    .sort(([schoolA], [schoolB]) => schoolA.localeCompare(schoolB))
    .map(([school, requests]) => {
      const children = requests
        .sort((a, b) => (a.student || '').localeCompare(b.student || ''))
        .map((request) => `<li><strong>${request.student}</strong><span>${request.parent} · ${request.serviceType}</span></li>`)
        .join('')
      return `<article class="transport-school-card"><div class="section-title"><div><h3>${school}</h3><p>${requests.length} 名学生需要接</p></div><span class="pill">${requests.length}</span></div><ul>${children}</ul></article>`
    })
    .join('')
  return `<section class="card"><div class="section-title"><div><h2>按学校汇总</h2><p>已完成付款，需要安排校车的学生</p></div><div class="admin-actions"><span class="pill">${paidRequests.length} 名学生</span><button class="button secondary" data-transport-xls>导出 XLS</button></div></div><div class="transport-school-grid">${cards}</div></section>`
}

function adminTransportTable(requests=adminTransportRequests()) {
  const positions=isProductionConnected ? Object.fromEntries(S.transportRequests.map(request=>[request.id,request.waitlistPosition])) : transportWaitlistPositions(S.transportRequests,S.students)
  const sortedRequests = [...requests].sort((a,b)=>compareTransportRequests(a,b,positions))
  const rows = sortedRequests.map((request) => {
    const statusClass = request.status === 'approved' || request.status === 'active' ? 'paid' : 'pending'
    return [escapeHtml(request.parent), adminStudentLink(request.studentId || `transport:${request.student}:${request.parent}`,request.student), escapeHtml(request.schoolName), transportRequestDescription(request), `<span class="status ${statusClass}">${transportRequestStatusLabel(request)}</span>`, transportPaymentBadge(request), adminTransportActions(request)]
  })
  return rows.length ? table(rows, ['家长', '学生', '学校', '说明', '状态', '付款', '操作']) : '<p class="muted">暂无符合筛选条件的校车申请。</p>'
}

function adminTransportRequests(filterSchool=true) {
  return S.transportRequests.filter(request=>!request.supersededAt && (S.termFilter==='all' || request.termId===S.termFilter) && (!filterSchool || !S.transportSchoolFilter || request.schoolName===S.transportSchoolFilter))
}

function transportRequestStatusLabel(request) {
  const position=request.status==='waitlisted' ? isProductionConnected ? request.waitlistPosition : transportWaitlistPositions(S.transportRequests,S.students)[request.id] : null
  return transportRequestLabel(request,{paid:transportRequestPaid(request),position})
}

function transportStatusLabel(status) {
  return ({ pending: '待审批', approved: '已预留', waitlisted:'候补', declined: '已拒绝', active: '已预留', completed: '已完成', withdrawn:'已撤回', cancelled:'已取消' })[status] || status
}

function transportRequestInTerm(request,termId) {
  return !request.supersededAt && Boolean(termId) && (request.termId || S.transportDestinations.find(item => item.id === request.destinationId)?.term_id) === termId
}
function currentTransportRequest(studentId) {
  return S.transportRequests.find(request => request.studentId === studentId && transportRequestInTerm(request,activeTerm()?.id))
}
function transportPersonalNote(request) {
  return (request?.scheduleNote || '').split('\n').filter(line=>!/^\s*(价格|儿童座椅|安全座椅)[:：]/.test(line)).join('\n').trim()
}
function transportRequestDescription(request) {
  const price=transportPricing(request)
  const seat=seatLabel(request.seatRequirement)
  return [`价格：${usd(price.semester)} / 学期${price.monthly == null ? '' : `；${usd(price.monthly)} / 月`}`,seat ? `安全座椅：${seat}` : '',transportPersonalNote(request)].filter(Boolean).map(escapeHtml).join('<br>') || '无'
}

function applicationAdminTable(visibleApps = filteredApplications()) {
  const rows = visibleApps.map((app) => {
    const [label, labelClass] = adminStatusLabel(app)
    return [escapeHtml(app.parent), adminStudentLink(app.studentId || `app:${app.student}:${app.parent}`,app.student), app.courseIds.map((id) => courseDisplayTitle(courseById(id))).filter(Boolean).join('<br>'), applicationPaymentPreference(app) || '未选择', `<span class="status ${labelClass}">${label}</span>`, adminActions(app)]
  })
  return table(rows, ['家长', '学生', '课程', '付款偏好', '状态', '操作'])
}

function adminActions(app) {
  if(app.droppedAt || app.supersededAt || isDeletedChild(app.studentId)) return ''
  const controls = []
  if (['submitted','under_review','waitlisted'].includes(app.status)) {
    controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:accept">通过</button><button class="button secondary compact-action" data-app-action="${app.id}:waitlist" ${app.status==='waitlisted' ? 'disabled' : ''}>候补</button><button class="button danger compact-action" data-app-action="${app.id}:decline">拒绝</button>`)
  }
  if (['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status) && invoiceForApplication(app) && !invoicePaidForApplication(app)) controls.push(`<button class="button rust compact-action" data-app-action="${app.id}:confirm">确认收款</button>`)
  if (['accepted','payment_open','invoiced','paid'].includes(app.status) && invoicePaidForApplication(app)) controls.push(`<button class="button primary compact-action" data-app-action="${app.id}:finalize">确认入班</button>`)
  if (['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status)) controls.push(`<button class="button danger compact-action" data-course-drop="${app.id}">退课</button>`)
  if (['submitted','under_review','waitlisted','accepted','payment_open','invoiced','paid','enrolled'].includes(app.status) && app.courseIds.length===1 && !isCamp(courseById(app.courseIds[0]))) controls.push(`<button class="button secondary compact-action" data-admin-course-change="${app.id}">更换课程</button>`)
  return `<div class="admin-actions">${controls.join('')}</div>`
}

function enrollmentsPage() {
  const term=S.terms.find(term=>term.id===S.termFilter) || activeTerm()
  const registrations=paidCourseRegistrations({termId:term?.id,courses,applications:S.applications,enrollments:S.enrollments,invoices:S.invoices})
  const busStudents=paidTransportStudentIds({termId:term?.id,requests:S.transportRequests,invoices:S.invoices})
  const registeredStudents=new Set([...registrations.map(item=>item.studentId),...busStudents]),registeredPairs=new Set(registrations.map(item=>item.studentId+':'+item.courseId))
  const chineseLevels=studentChineseLevels(registrations,courses),filters=S.adminStudentFilters
  const profiles=new Map(S.students.map(student=>[student.id,student]))
  const candidates=adminChildApplicationGroups({includeDeleted:S.adminShowDeletedStudents}).map(group=>{const student=profiles.get(group.studentId);return {...group,chineseLevels:[...(chineseLevels.get(group.studentId) || [])],publicGrade:student?.grade || '',publicSchool:normalizeSchoolName(student?.school || '')}}).filter(group=>!S.adminStudentRegisteredOnly || registeredStudents.has(group.studentId))
  const groups=filterStudentGroups(candidates,filters)
  const page=childApplicationPage(groups,{pendingOnly:false,query:filters.query,page:S.adminStudentPage})
  const chineseOptions=[...new Set(courses.filter(course=>!courseIsDeleted(course) && (!course.termId || course.termId===term?.id)).map(chineseCourseLevel).filter(Boolean))].sort((a,b)=>compareCourseGrades([a],[b]))
  const schoolOptions=[...new Set(S.students.map(student=>normalizeSchoolName(student.school || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}))
  const publicGrades=[...new Set([...gradeLabels,'已毕业',...S.students.map(student=>student.grade).filter(Boolean)])].sort(compareGrades)
  const controls=`<div class="catalog-filters student-management-filters"><label class="field-label">搜索学生姓名或学号<input class="field-input" type="search" id="student-search" value="${escapeHtml(filters.query)}" placeholder="输入姓名或学号"></label><label class="field-label">马立平中文年级<select class="field-input" id="student-chinese-grade"><option value="">所有中文年级</option>${[...chineseOptions,'__none'].map(level=>`<option value="${escapeHtml(level)}" ${filters.chineseGrade===level?'selected':''}>${escapeHtml(chineseLevelLabel(level))}</option>`).join('')}</select></label><label class="field-label">公立学校年级<select class="field-input" id="student-public-grade"><option value="">所有公立学校年级</option>${publicGrades.map(grade=>`<option value="${escapeHtml(grade)}" ${filters.publicGrade===grade?'selected':''}>${escapeHtml(gradeLabel(grade))}</option>`).join('')}</select></label><label class="field-label">公立小学名称<select class="field-input" id="student-public-school"><option value="">所有学校</option>${[...schoolOptions,'__unfilled'].map(school=>`<option value="${escapeHtml(school)}" ${filters.school===school?'selected':''}>${escapeHtml(school==='__unfilled'?'尚未填写学校':school)}</option>`).join('')}</select></label></div><p class="muted tiny">中文年级取自对应学期已缴费的中文课程；公立学校年级和小学名称取自学生档案。</p>`
  S.adminStudentPage=page.page
  const visibleStudents=new Set(page.items.map(group=>group.studentId))
  const pagination=`<div class="admin-actions admin-child-pagination"><button class="button secondary" type="button" data-student-page="previous" ${page.page===0?'disabled':''}>上一页</button><span>第 ${page.page+1} / ${page.pages} 页 · 共 ${page.total} 人</span><button class="button secondary" type="button" data-student-page="next" ${page.page>=page.pages-1?'disabled':''}>下一页</button></div>`
  const rows=S.enrollments.filter(enrollment=>visibleStudents.has(enrollment.studentId) && (S.adminStudentRegisteredOnly ? enrollment.termId===term?.id && enrollment.status==='active' && !enrollment.droppedAt && registeredPairs.has(enrollment.studentId+':'+enrollment.courseId) : termMatches(enrollment))).map(enrollment=>[
    escapeHtml(enrollment.student),gradeLabel(enrollment.grade),escapeHtml(enrollment.courseTitle),escapeHtml(enrollment.teacherName || '待定'),escapeHtml(enrollment.school),
    `<span class="status ${enrollment.droppedAt?'pending':'paid'}">${enrollment.droppedAt?'已退课':statusLabel(enrollment.status)}</span>`
  ])
  const current=term?.id===activeTerm()?.id || S.termFilter==='all'
  return `${head('STUDENTS','学生管理','查看学生资料、学期确认状态、操作记录和正式报名。','<button class="button secondary" data-backup-csv>⇩ 导出 CSV</button>')}${termSelector()}
    <section class="card table-card" id="student-management"><div class="section-title"><div><h2>学生资料与学期确认</h2><p>${page.total} 名学生 · 每页最多 5 人${S.adminStudentRegisteredOnly?' · '+escapeHtml(term?termDisplayName(term):'尚未设置当前学期')+'普通课程或校车已付款／部分付款':''}</p></div><div class="admin-child-checkboxes"><label class="deleted-course-toggle"><input type="checkbox" id="student-registered-only" ${S.adminStudentRegisteredOnly?'checked':''}>仅显示${current?'当前':'所选'}学期已注册学生</label><label class="deleted-course-toggle"><input type="checkbox" id="show-deleted-students" ${S.adminShowDeletedStudents?'checked':''}>显示已删除学生</label></div></div>${S.adminStudentRegisteredOnly?'<p class="muted tiny">计普通课程或校车已缴费的学生，不含仅有 Camp 报名；未付款及待审核申请请到“申请”管理。</p>':''}${controls}${page.items.length?adminChildApplicationQueue(page.items,pagination):'<p class="muted">没有符合筛选条件的学生。</p>'+pagination}</section>
    <section class="card table-card"><div class="section-title"><div><h2>本页学生正式报名名单</h2><p>${rows.length} 条报名记录；部分付款但尚未确认入班的学生仍可在上方查看和管理。</p></div></div>${rows.length?table(rows,['学生','年级','课程','老师','学校','状态']):'<p class="muted">本页学生暂无符合条件的正式报名。</p>'}</section>`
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
        ['课程', '课程、费用、容量、授课老师'],
        ['老师', '老师资料和绑定邮箱'],
        ['学期', '学期设置'],
        ['学生', '学生资料'],
        ['申请', '申请状态和审核信息'],
        ['报名', '正式报名名单'],
        ['账单', '账单和付款状态'],
        ['收款', 'Zelle/Stripe 收款记录']
      ], ['数据集', '说明'])}
    </section>`
}

function applicationModal(course) {
  const preferred = S.students.find((student) => canEditChild(student.id) && student.id === S.applicationStudentId && courseFitsStudent(course, student) && !hasActiveCourseApplication(student.id, course.id))
  const selectedStudent = preferred || S.students.find((student) => canEditChild(student.id) && courseFitsStudent(course, student) && !hasActiveCourseApplication(student.id, course.id)) || null
  const months = course.billingMonths || 4.5
  const visual = courseVisual(course)
  const priceSummary = courseAllowsMonthly(course)
    ? `${usd(courseSemesterTuition(course, months))} / 学期 · ${usd(courseMonthlyTuition(course))} / 月 · 可一次性付清或按月支付`
    : `${usd(courseSemesterTuition(course, months))} / 学期 · 仅整学期付款`
  const studentPicker = activeChildren().length
    ? `<label class="field-label">选择孩子</label><div class="student-picker">${activeChildren().map((student) => {
      const alreadyApplied = hasActiveCourseApplication(student.id, course.id)
      const eligible = courseFitsStudent(course, student) && canEditChild(student.id)
      return `<button class="student-option ${selectedStudent?.id === student.id ? 'selected' : ''}" data-student-pick="${student.id}" ${alreadyApplied || !eligible ? 'disabled' : ''}><div class="mini-avatar">${initials(student.name)}</div><div><strong>${student.name}</strong><span>${!canEditChild(student.id) ? '当前权限不能申请课程' : alreadyApplied ? '已申请这门课' : !eligible ? '年级不适用' : `${gradeLabel(student.grade) || '年级待填'} · ${student.school || '学校待填'}`}</span></div></button>`
    }).join('')}</div>`
    : '<div class="order-box"><h3>请先添加孩子档案</h3><p class="tiny">孩子姓名、年级、学校和注意事项需要先保存在孩子档案里。</p><button class="button primary" data-page="children" data-close>去添加孩子</button></div>'
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${sectionLabel("APPLICATION")}</span><h2>提交申请</h2></div><button class="icon-button" data-close>×</button></div>
    <div class="steps"><span class="active">1 学生</span><i></i><span>2 意向</span><i></i><span>3 提交</span></div>
    <div class="modal-content" id="flow"><div class="selected-program"><div class="course-symbol ${visual.color}">${visual.icon}</div><div><strong>${courseDisplayTitle(course)}</strong><span>${courseDisplayTime(course)} · ${priceSummary}</span></div></div>
      ${studentPicker}
    </div>
    <div class="modal-actions"><button class="button secondary" data-close>取消</button><button class="button primary wide" id="next">继续</button></div></div></div>`
}

function studentModal(student = {}) {
  const editable = !student.id || canEditChild(student.id)
  const reviewTerm = currentReviewTerm()
  const familyContacts = newChildEmergencyContacts(ownParentProfile() || {})
  const matched = new Set()
  const contacts = (student.id ? studentEmergencyContacts(student) : familyContacts).map(contact => {
    const index = familyContacts.findIndex((source,i) => !matched.has(i) && ['name','phone','relationship'].every(key => source[key] === contact[key]))
    if (index < 0) return contact
    matched.add(index)
    return {...contact,familyContactIndex:index}
  })
  const { firstName, lastName } = splitStudentName(student.name || '')
  const gradeOptions = [...gradeLabels, '已毕业']
    .map((grade) => `<option value="${grade}" ${normalizeGradeLabel(student.grade) === grade ? 'selected' : ''}>${gradeLabel(grade)}</option>`)
    .join('')
  const schools = [...new Set(availableTransportDestinations().map(destination => destination.school_name.trim()).filter(Boolean))]
  const savedSchool = (student.school || '').trim()
  const selectedSchool = schools.find(school => school === savedSchool)
    || schools.find(school => normalizeSchoolName(school) === normalizeSchoolName(savedSchool)) || savedSchool
  const isOtherSchool = Boolean(selectedSchool && !schools.includes(selectedSchool))
  const schoolOptions = schools
    .map(school => `<option value="${escapeHtml(school)}" ${selectedSchool === school ? 'selected' : ''}>${escapeHtml(school)}</option>`)
    .join('')
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${sectionLabel("CHILD PROFILE")}</span><h2>${student.id ? editable ? '编辑孩子档案' : '查看孩子档案' : '添加孩子'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="student-form" data-save-request="${crypto.randomUUID()}">
      <input type="hidden" id="profile-student-id" value="${student.id || ''}">
      <p class="student-number">学号：<strong>${student.id ? escapeHtml(student.studentNumber || '待分配') : '保存档案后自动生成'}</strong></p>
      ${!editable ? `<p class="muted">当前权限：${parentPermissionLabel(permissionForChild(student.id))}，此档案仅供查看。</p>` : ''}<fieldset class="profile-fields" ${editable ? '' : 'disabled'}>
      <div class="form-grid">
        <label>名字<input class="field-input" id="profile-student-first-name" required value="${escapeHtml(firstName)}" placeholder="名字"></label>
        <label>姓氏<input class="field-input" id="profile-student-last-name" required value="${escapeHtml(lastName)}" placeholder="姓氏"></label>
      </div>
      <label>年级<select class="field-input" id="profile-student-grade" required><option value="">请选择年级</option>${gradeOptions}</select></label>
      <p class="muted tiny">请填写当前年级。每年 8 月 1 日自动升一级，Grade 5 后标记为“已毕业”。</p>
      <label>学校<select class="field-input" id="profile-student-school" required><option value="">请选择学校</option>${schoolOptions}<option value="__other__" ${isOtherSchool ? 'selected' : ''}>Others / 其他学校</option></select></label>
      <label id="other-school-field" ${isOtherSchool ? '' : 'hidden'}>学校名称<input class="field-input" id="profile-student-other-school" value="${isOtherSchool ? escapeHtml(selectedSchool) : ''}" ${isOtherSchool ? 'required' : ''}></label>
      <div><h3>紧急联系人</h3><p class="muted">${editable ? '可勾选“我的资料”中已保存的联系人，也可在下方填写或修改。' : ''}该孩子的联系人单独保存；手动添加时可勾选同步保存到我的资料，不会修改其他孩子。</p>${editable && familyContacts.length ? `<fieldset class="sharing-options" id="student-family-contacts"><legend>从我的紧急联系人中选择</legend>${familyContacts.map((contact,index) => `<label><input type="checkbox" data-family-contact="${index}" ${matched.has(index) ? 'checked' : ''}>${escapeHtml(contact.name)} · ${escapeHtml(contact.relationship)}</label>`).join('')}</fieldset>` : editable ? '<p class="muted">“我的资料”中暂无已保存的紧急联系人，可先在下方填写。</p>' : ''}${emergencyContactEditor('student-emergency',contacts,!editable)}</div>
      <div class="form-grid"><label>儿医姓名 / 诊所（必填）<input class="field-input" id="profile-pediatrician" required value="${escapeHtml(student.pediatrician || '')}"></label><label>儿医联系电话（必填）<input class="field-input" id="profile-pediatrician-phone" type="tel" required value="${escapeHtml(student.pediatricianPhone || '')}"></label></div>
      <label>过敏信息（必填；没有请填“无”或 None）<textarea class="demo-textarea" id="profile-student-allergies" required placeholder="没有请填写“无”或 None">${escapeHtml(student.allergies || '')}</textarea></label>
      <label>其他注意事项<textarea class="demo-textarea" id="profile-student-notes">${escapeHtml(student.notes || '')}</textarea></label>
      ${S.parentSharingError ? `<p role="alert">${escapeHtml(errorLabel(S.parentSharingError))}</p>` : !student.id || student.parentId === S.user?.id ? `<fieldset class="sharing-options" id="student-sharing-options"><legend>分享给已邀请的家长（选填）</legend><p class="muted">勾选后，对方接受邀请即可按该家长的统一权限访问此孩子。取消勾选将停止共享此孩子。</p>${S.parentSharingAccounts.map(account => `<label><input type="checkbox" name="student-share-email" value="${escapeHtml(account.email)}" ${account.student_ids?.includes(student.id) ? 'checked' : ''}>${escapeHtml(account.email)} · ${parentPermissionLabel(account.permission)}${account.accepted ? '' : '（待接受邀请）'}</label>`).join('') || '<p class="muted">暂无受邀家长，可先保存孩子，再到“我的资料”发送邀请。</p>'}</fieldset>` : '<p class="muted">此孩子由另一位家长分享给您，资料修改取决于您获授的权限；共享范围由档案建立者管理。</p>'}
      ${editable && reviewTerm ? `<fieldset class="sharing-options"><legend>本学期资料确认 · ${escapeHtml(termDisplayName(reviewTerm))}</legend><input type="hidden" id="student-review-term" value="${escapeHtml(reviewTerm.id)}"><label><input type="checkbox" id="student-term-review" required ${studentNeedsTermReview(student,reviewTerm) ? '' : 'checked'}>我已核对姓名、年级、学校、紧急联系人、儿医及过敏信息，确认用于本学期报名。</label><p class="muted tiny">每个孩子每学期确认一次，确认后才可报名本学期课程、营队 或校车。</p></fieldset>` : ''}
      </fieldset><div class="modal-actions">${canDeleteChild(student) ? `<button class="button secondary child-delete-button" type="button" data-child-delete="${student.id}">移除档案</button>` : ''}<button class="button secondary" type="button" data-close>${editable ? '取消' : '关闭'}</button>${editable ? `<button class="button primary" type="submit">${reviewTerm ? '保存并确认本学期资料' : '保存孩子'}</button>` : ''}</div>
    </form></div></div>`
}

function courseModal(course = {}) {
  const camp = isCamp(course)
  const teacherOptions = ['<option value="">TBD</option>'].concat(S.teachers.map((teacher) => `<option value="${teacher.id}" ${course.teacherId === teacher.id ? 'selected' : ''}>${escapeHtml(teacher.full_name)}</option>`)).join('')
  const terms = availableTerms()
  const selectedTerm = terms.find((term) => term.id === (course.termId || S.termFilter)) || activeTerm()
  const termOptions = terms.map((term) => `<option value="${term.id}" ${selectedTerm?.id === term.id ? 'selected' : ''}>${term.name || `${term.year} ${seasonLabel(term.season)}`}</option>`).join('')
  const billingMonths = course.billingMonths || selectedTerm?.billing_months || selectedTerm?.billingMonths || 4.5
  const pricing = course.id ? coursePricing(course, billingMonths) : { semester: '', monthly: null }
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${isCamp(course) ? 'CAMP' : 'COURSE'}</span><h2>${course.id ? '编辑课程' : isCamp(course) ? '新建营队' : '新建课程'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="course-form" data-course-kind="${camp ? 'camp' : 'courses'}">
      <input type="hidden" id="course-id" value="${course.id || ''}">
      ${!course.id ? `<label>从现有${camp ? '营队' : '课程'}复制（选填）<select class="field-input" id="course-copy-source">${courseCopyOptions(selectedTerm?.id, camp)}</select></label><p class="muted">仅列出所选学期和上一学期的${camp ? '营队' : '课程'}。复制后可继续修改，保存为所选学期的新项目。</p>` : ''}
      <label>课程名称<input class="field-input" id="course-title" required value="${courseDisplayTitle(course) || ''}" placeholder="马立平中文"></label>
      ${camp ? '<input type="hidden" id="course-category" value="Camp"><p class="field-label">项目类型：营队</p>' : `<label>类别<select class="field-input" id="course-category">${['中文', '数学', '美术', '舞蹈', '阅读', '音乐'].map((category) => `<option ${course.cat === category ? 'selected' : ''}>${category}</option>`).join('')}</select></label>`}
      <label>授课老师<select class="field-input" id="course-teacher">${teacherOptions}</select></label>
      <fieldset class="grade-choices"><legend>适用学生年级</legend>${gradeLabels.map((grade) => `<label><input type="checkbox" name="eligible-grade" value="${grade}" ${courseEligibleGrades(course).includes(grade) ? 'checked' : ''}> ${gradeLabel(grade)}</label>`).join('')}</fieldset>
      <div class="form-grid"><label>学期<select class="field-input" id="course-term">${termOptions}</select></label><label>本学期月数<input class="field-input" id="term-billing-months" type="number" min="1" max="12" step="0.5" value="${billingMonths}"></label></div>
      <fieldset class="grade-choices"><legend>星期（可多选，至少选择一天）</legend>${weekdayLabels.map((day) => `<label><input type="checkbox" name="course-weekday" value="${day}" ${parseWeekdays(course.weekday).includes(day) ? 'checked' : ''}> ${day}</label>`).join('')}</fieldset>
      <div class="form-grid"><label>开始时间<input class="field-input" id="course-starts" type="time" value="${course.startsAt || ''}"></label><label>结束时间<input class="field-input" id="course-ends" type="time" value="${course.endsAt || ''}"></label></div>
      <div class="form-grid"><label>课程总名额（必填）<input class="field-input" id="course-capacity" type="number" min="1" max="2147483647" step="1" required value="${course.capacity ?? 12}"></label><label>状态<select class="field-input" id="course-status"><option value="open" ${courseStatus(course) === 'open' ? 'selected' : ''}>开放报名</option><option value="closed" ${courseStatus(course) === 'closed' ? 'selected' : ''}>已关闭</option></select></label></div>
      ${!camp ? `<label class="checkbox-label"><input type="checkbox" id="course-allow-trial" ${course.allowTrial?'checked':''}>允许试课</label>` : ''}
      <div class="form-grid"><label>学费/每学期（必填）<input class="field-input" id="course-tuition" type="number" min="0" step="0.01" required value="${pricing.semester}"></label><label>学费/每月（选填）<input class="field-input" id="course-monthly-tuition" type="number" min="0" step="0.01" value="${pricing.monthly ?? ''}" placeholder="留空则仅支持整学期付款"></label></div>
      <div class="course-fees-grid">${courseFeeTypes.map(({key,label})=>`<label>${label}<input class="field-input" id="course-${key}-fee" type="number" min="0" step="0.01" value="${course[key+'Fee'] || 0}"><select class="field-input" id="course-${key}-fee-required" aria-label="${label}购买要求"><option value="false" ${!course[key+'FeeRequired']?'selected':''}>可选购买</option><option value="true" ${course[key+'FeeRequired']?'selected':''}>必须购买</option></select></label>`).join('')}</div>
      <label>地点<input class="field-input" id="course-location" value="${course.location || ''}" placeholder="教室 / 校区"></label>
      <label>课程介绍<textarea id="course-description" class="demo-textarea" placeholder="课程简介...">${course.desc || ''}</textarea></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存课程</button></div>
      ${course.id && S.role === 'admin' ? `<div class="course-danger-zone"><button class="button danger" type="button" data-course-delete="${escapeHtml(course.id)}">标记${camp ? '营队' : '课程'}为已删除</button></div>` : ''}
    </form></div></div>`
}

function copyableCoursesForTerm(termId, camp) {
  const termIds = copyableTermIds(availableTerms(), termId)
  return courses.filter((course) => !courseIsDeleted(course) && termIds.includes(course.termId) && isCamp(course) === camp)
    .sort((left, right) => termIds.indexOf(left.termId) - termIds.indexOf(right.termId) || courseDisplayTitle(left).localeCompare(courseDisplayTitle(right), 'zh-CN', { numeric: true }))
}

function courseCopyOptions(termId, camp) {
  const sources = copyableCoursesForTerm(termId, camp)
  return '<option value="">不复制，手动填写</option>' + (sources.length
    ? sources.map((source) => `<option value="${escapeHtml(source.id)}">${escapeHtml(courseDisplayTitle(source))} · ${escapeHtml(termDisplayName(availableTerms().find((term) => term.id === source.termId)))}</option>`).join('')
    : '<option disabled>所选学期及上一学期暂无可复制的项目</option>')
}

function copyCourseToForm(courseId) {
  const course = courseById(courseId)
  if (!course || $('#course-id')?.value) return
  if (isCamp(course) !== ($('#course-form')?.dataset.courseKind === 'camp')) return
  if (!copyableCoursesForTerm($('#course-term')?.value, isCamp(course)).some((source) => source.id === course.id)) return
  const pricing = coursePricing(course)
  const values = {
    'course-title': courseDisplayTitle(course),
    'course-category': course.cat,
    'course-teacher': course.teacherId || '',
    'course-starts': course.startsAt || '',
    'course-ends': course.endsAt || '',
    'course-capacity': course.capacity || 12,
    'course-status': courseStatus(course),
    'course-tuition': pricing.semester,
    'course-monthly-tuition': pricing.monthly ?? '',
    ...Object.fromEntries(courseFeeTypes.flatMap(({key})=>[['course-'+key+'-fee',course[key+'Fee'] || 0],['course-'+key+'-fee-required',String(course[key+'FeeRequired']===true)]])),
    'course-location': course.location || '',
    'course-description': course.desc || ''
  }
  Object.entries(values).forEach(([id, value]) => {
    const input = $(`#${id}`)
    if (!input) return
    if (input.tagName === 'SELECT' && !Array.from(input.options).some((option) => option.value === String(value))) {
      if (id === 'course-teacher') input.value = ''
      return
    }
    input.value = value
  })
  const grades = courseEligibleGrades(course)
  $$('[name="eligible-grade"]').forEach((input) => { input.checked = grades.includes(input.value) })
  const days = parseWeekdays(course.weekday)
  if($('#course-allow-trial')) $('#course-allow-trial').checked=course.allowTrial===true
  $$('[name="course-weekday"]').forEach((input) => { input.checked = days.includes(input.value) })
  toast('课程信息已复制，可修改后保存为新课程')
}

function teacherModal(teacher = {}) {
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${sectionLabel("TEACHER")}</span><h2>${teacher.id ? '编辑老师' : '新增老师'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="teacher-form">
      <input id="teacher-id" type="hidden" value="${escapeHtml(teacher.id || '')}">
      <label>老师姓名<input class="field-input" id="teacher-name" required value="${escapeHtml(teacher.full_name || '')}" placeholder="Teacher full name"></label>
      <label>家长端显示名（Preferred name，选填）<input class="field-input" id="teacher-preferred-name" value="${escapeHtml(teacher.preferred_name || '')}" placeholder="例如 Mrs. Shen"></label><p class="muted">家长端的课程、消息和作业优先使用此称呼；留空时显示老师原名。管理员和教师端仍显示全名。</p>
      <label>邮箱（必填）<input class="field-input" id="teacher-email" type="email" required value="${escapeHtml(teacher.email || '')}" placeholder="teacher@example.com"></label>
      ${teacher.profile_id ? '<p class="muted">修改邮箱或停用老师会取消教师身份绑定；启用后可向当前邮箱重新发送邀请。原有家长资料会保留。</p>' : ''}
      <label>电话（必填）<input class="field-input" id="teacher-phone" type="tel" required value="${escapeHtml(teacher.phone || '')}" autocomplete="tel"></label>
      <label>微信（选填）<input class="field-input" id="teacher-wechat" value="${escapeHtml(teacher.wechat || '')}"></label>
      <label class="check-row"><input id="teacher-active" type="checkbox" ${teacher.active !== false ? 'checked' : ''}><div><strong>启用（Active）</strong><span>取消勾选为停用（Inactive）。</span></div></label>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存老师</button></div>
    </form></div></div>`
}

function termModal(term = {}) {
  const startsOn = term.starts_on || term.startsOn || ''
  const endsOn = term.ends_on || term.endsOn || ''
  const billingMonths = term.billing_months || term.billingMonths || 4.5
  const penalty = Number(term.penalty_cents || 0) / 100 || term.penalty || 0
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${sectionLabel("TERM")}</span><h2>${term.id ? '编辑学期' : '新增学期'}</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="term-form">
      <input type="hidden" id="term-id" value="${term.id || ''}">
      <label>学期名称<input class="field-input" id="term-name" required value="${term.name || ''}" placeholder="2027 春季学期"></label>
      <div class="form-grid"><label>年份<input class="field-input" id="term-year" type="number" required value="${term.year || new Date().getFullYear()}"></label><label>季节<select class="field-input" id="term-season"><option ${term.season === 'Spring' || term.season === '春季' ? 'selected' : ''} value="Spring">春季</option><option ${term.season === 'Summer' || term.season === '夏季' ? 'selected' : ''} value="Summer">夏季</option><option ${term.season === 'Fall' || term.season === '秋季' ? 'selected' : ''} value="Fall">秋季</option><option ${term.season === 'Winter' || term.season === '冬季' ? 'selected' : ''} value="Winter">冬季</option></select></label></div>
      <div class="form-grid"><label>开始日期<input class="field-input" id="term-starts" type="date" required value="${startsOn}"></label><label>结束日期<input class="field-input" id="term-ends" type="date" required value="${endsOn}"></label></div>
      <div class="form-grid"><label>计费月数<input class="field-input" id="term-billing" type="number" min="1" max="12" step="0.5" required value="${billingMonths}"></label><label>逾期费用<input class="field-input" id="term-penalty" type="number" min="0" step="1" value="${penalty}"></label></div>
      <label>状态<select class="field-input" id="term-status"><option value="active" ${(term.status || 'active') === 'active' ? 'selected' : ''}>进行中</option><option value="closed" ${term.status === 'closed' ? 'selected' : ''}>已关闭</option></select></label>
      <label class="check-row"><input id="term-application-open" type="checkbox" ${(term.application_open ?? term.applicationOpen ?? true) ? 'checked' : ''}><div><strong>开放报名</strong><span>允许家长提交这个学期的新申请。</span></div></label>
      <p class="muted">付款由每份账单的“公开”和“用于付款”控制，无需单独开放学期付款。</p>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存学期</button></div>
    </form></div></div>`
}

function invoiceVersionsModal(invoice) {
  const versions=S.invoiceVersions.filter(v=>v.invoiceId===invoice.id && !v.deletedAt).sort(compareInvoiceTime)
  const latest=Math.max(...versions.map(v=>v.versionNumber))
  const rows=versions.map(v=>[`V${String(v.versionNumber).padStart(2,'0')}${v.isEin || v.document?.snapshot?.show_ein?'-EIN':''}`,
    `<input type="month" aria-label="第 ${v.versionNumber} 版账单月份" data-version-month="${v.id}" value="${escapeHtml(invoiceNumberMonth(invoice) || invoiceMonth(v) || invoiceMonth(invoice))}" ${invoiceNumberMonth(invoice) || v.firstPublishedAt || v.isPublished ? 'disabled' : ''}>${v.isCamp ? '<span class="tiny">Camp 账单</span>' : ''}`,
    escapeHtml(formatStudentStampTime(v.createdAt)),usd(v.total || 0),escapeHtml(statusLabel(v.status)),
    `<label class="checkbox-label"><input type="checkbox" data-version-visibility="${v.id}" ${v.isPublished?'checked':''}> 公开</label>`,
    `<label class="checkbox-label"><input type="radio" name="invoice-payment-version" data-version-payment="${v.id}" ${invoice.paymentVersionId===v.id?'checked':''} ${!v.isPublished?'disabled':''}> 用于付款</label>`,
    `<div class="admin-actions"><button class="button secondary compact-action" data-version-view="${v.id}">查看</button><button class="button secondary compact-action" data-version-download="${v.id}">下载 PDF</button>${!v.isPublished && v.id!==invoice.currentVersionId && v.id!==invoice.paymentVersionId && v.versionNumber<latest ? `<button class="button rust compact-action" data-version-delete="${v.id}">删除无效版本</button>` : ''}</div>`])
  return `<div class="modal-layer" id="modal"><div class="modal invoice-modal invoice-version-modal"><div class="modal-head"><h2>家长端账单版本 ${escapeHtml(invoiceDisplayNumber(invoice))}</h2><button class="icon-button" data-close>×</button></div><div class="modal-content"><p>请选择账单月份后勾选公开。同一账单可同时公开多个版本，家长可分别查看和下载；多个版本共用收款记录，不会重复开账。首份账单默认公开并用于付款。普通修改版自动公开并用于付款，同时取消旧版公开；带 EIN 的修改版默认公开但不用于付款，原账单状态保持不变。可以手动公开或隐藏版本，并指定任意已公开版本用于付款；切换时实际收费内容同步采用所选版本，已有收款保留。除营队外，同一学生同月的另一份账单仍需先取消公开。</p><p class="tiny">公开过的版本月份固定。已被新版替代且未公开的无效版本可彻底删除，对应修改和公开历史一并删除，无法恢复。实际收款、公开课程内容、单价及选课记录不受影响。取消公开不能撤回已下载或收到的文件，邮件草稿另行控制。</p>${table(rows,['版本','账单月份','生成时间','金额','付款状态','家长端可见','付款版本','操作'])}${invoice.paymentVersionId?`<button class="button secondary" type="button" data-payment-version-pause="${invoice.paymentVersionId}">暂停付款入口</button>`:'<p class="tiny">尚未指定付款版本，家长暂不能付款。</p>'}<p id="version-action-error" role="alert"></p></div></div></div>`
}

function bindInvoiceVersions() {
  $$('[data-version-payment],[data-payment-version-pause]').forEach(input=>{
    if(input.dataset.paymentBound)return;input.dataset.paymentBound='true'
    const choose=async()=>{
      if(S.role!=='admin')return
      const versionId=input.dataset.versionPayment || input.dataset.paymentVersionPause,enabled=Boolean(input.dataset.versionPayment)
      const version=S.invoiceVersions.find(v=>v.id===versionId),invoice=S.invoices.find(i=>i.id===version?.invoiceId)
      input.disabled=true
      try {
        if(isProductionConnected){await setInvoicePaymentVersion(versionId,enabled);await refreshRemoteData()}
        else {
          if(enabled && !version.isPublished)throw new Error('请先公开有效的账单版本，再设为付款版本')
          if(enabled)restoreInvoiceVersion(invoice,version)
          invoice.paymentVersionId=enabled?versionId:null
        }
        render();$('#modal').outerHTML=invoiceVersionsModal(S.invoices.find(i=>i.id===invoice.id));modalBind();toast(enabled?'付款版本已指定':'付款入口已暂停')
      }catch(error){input.checked=invoice?.paymentVersionId===versionId;input.disabled=false;$('#version-action-error').textContent=errorLabel(error.message || '设置付款版本失败')}
    }
    if(input.dataset.versionPayment)input.onchange=choose;else input.onclick=choose
  })
  $$('[data-invoice-versions]').forEach(button=>{
    if(button.dataset.bound) return;button.dataset.bound='true'
    button.onclick=()=>{const invoice=S.invoices.find(item=>item.id===button.dataset.invoiceVersions);if(S.role!=='admin'||!invoice)return;$('#modal')?.remove();document.body.insertAdjacentHTML('beforeend',invoiceVersionsModal(invoice));modalBind()}
  })
  $$('[data-version-visibility]').forEach(input=>{
    if(input.dataset.bound) return;input.dataset.bound='true'
    input.onchange=async()=>{
      if(S.role!=='admin')return
      const visible=input.checked;input.disabled=true
      try {
        const month=$(`[data-version-month="${input.dataset.versionVisibility}"]`)?.value || null
        if(visible && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month || ''))throw new Error('公开前请选择账单月份')
        if(isProductionConnected){await setInvoiceVersionVisibility(input.dataset.versionVisibility,visible,visible?month:null);await refreshRemoteData()}
        else {
          const v=S.invoiceVersions.find(item=>item.id===input.dataset.versionVisibility)
          if(visible) {
            if(v.firstPublishedAt && invoiceMonth(v)!==month)throw new Error('已公开过的版本不能更改月份，请编辑账单后公开新版本')
            const current=S.invoices.find(item=>item.id===v.invoiceId)
            const apps=S.applications.filter(app=>current?.applicationIds?.includes(app.id) || current?.applicationId===app.id)
            const linked=apps.flatMap(app=>app.courseIds || []).map(courseById).filter(Boolean)
            v.isCamp=Boolean(linked.length && linked.every(isCamp) && !current?.transportRequestIds?.length)
            if(/^GGA-\d{6,}-\d{6}(?:-C\d+)?$/.test(current?.number || '') && current.number.split('-')[2]!==month.replace('-',''))throw new Error('账单月份须与编号中的月份一致；其他月份请另建账单')
            if(!v.isCamp && S.invoiceVersions.some(other=>other.invoiceId!==v.invoiceId && other.isPublished && !other.deletedAt && !other.isCamp && other.document?.studentId===v.document?.studentId && invoiceMonth(other)===month))throw new Error(`此学生在 ${month} 已有另一份有效账单；同一账单可同时公开多个版本`)
            v.billingMonth=month+'-01';v.firstPublishedAt ||= new Date().toISOString()
          }
          v.isPublished=visible;v.publishedAt=visible?new Date().toISOString():null
          const owner=S.invoices.find(i=>i.id===v.invoiceId);if(!visible && owner?.paymentVersionId===v.id)owner.paymentVersionId=null
        }
        const version=S.invoiceVersions.find(item=>item.id===input.dataset.versionVisibility),invoice=S.invoices.find(item=>item.id===version?.invoiceId)
        render();if(invoice){$('#modal').outerHTML=invoiceVersionsModal(invoice);modalBind()}
        toast(visible?'这个版本已向对应家长公开':'这个版本已在家长端隐藏')
      }catch(error){input.checked=!visible;input.disabled=false;const target=$('#version-action-error');if(target)target.textContent=error.message;else toast(error.message)}
    }
  })
  $$('[data-version-delete]').forEach(button=>{
    if(button.dataset.bound)return;button.dataset.bound='true'
    button.onclick=async()=>{
      if(S.role!=='admin')return
      const version=S.invoiceVersions.find(v=>v.id===button.dataset.versionDelete),invoice=S.invoices.find(i=>i.id===version?.invoiceId)
      if(!version || !invoice || !window.confirm(`确认彻底删除第 ${version.versionNumber} 版无效账单及其对应的修改、公开历史？删除后无法恢复。有效账单、实际收款、公开课程内容、课程单价和选课记录不受影响。`))return
      button.disabled=true
      try {
        if(isProductionConnected){await deleteInvalidInvoiceVersion(version.id);await refreshRemoteData()}
        else {
          if(version.isPublished || !S.invoiceVersions.some(v=>v.invoiceId===invoice.id && !v.deletedAt && v.versionNumber>version.versionNumber))throw new Error('只能删除已被新版本替代且未公开的无效版本')
          S.invoiceVersions=S.invoiceVersions.filter(v=>v.id!==version.id)
          invoice.editHistory=(invoice.editHistory || []).filter(h=>h.revision!==version.document?.revision && h.before?.revision!==version.document?.revision)
        }
        render();$('#modal').outerHTML=invoiceVersionsModal(invoice);modalBind();toast('无效账单版本已删除')
      }catch(error){button.disabled=false;$('#version-action-error').textContent=error.message}
    }
  })
  $$('[data-version-view]').forEach(button=>{
    if(button.dataset.bound)return;button.dataset.bound='true'
    button.onclick=async()=>{
      button.disabled=true
      try {
        let version=(S.role==='parent' ? parentInvoiceVersions() : S.invoiceVersions).find(item=>item.id===button.dataset.versionView)
        if(isProductionConnected) {
          const loaded=await readInvoiceVersion(button.dataset.versionView)
          if(S.role==='parent')version={...parentInvoiceVersions().find(item=>item.id===loaded.id),...loaded,payable:version?.payable,currentBalance:version?.currentBalance};else version=loaded
        }
        if(!version?.document || S.role==='parent'&&!version.isPublished)throw new Error('这个版本尚未公开')
        const model=publishedInvoiceModel(version)
        $('#modal')?.remove();document.body.insertAdjacentHTML('beforeend',invoiceModal(model));modalBind()
      }catch(error){toast(error.message);button.disabled=false}
    }
  })
  $$('[data-version-download]').forEach(button=>{
    if(button.dataset.bound)return;button.dataset.bound='true'
    button.onclick=async()=>{
      button.disabled=true
      try {
        if(!isProductionConnected) {toast('演示模式可查看版本后使用“打印 / 保存 PDF”');return}
        const blob=await downloadInvoiceVersionPdf(button.dataset.versionDownload),url=URL.createObjectURL(blob),link=document.createElement('a')
        const version=S.invoiceVersions.find(item=>item.id===button.dataset.versionDownload),invoice=S.invoices.find(item=>item.id===version?.invoiceId)
        link.href=url;link.download=`Invoice-${invoiceDisplayNumber({...invoice,...version?.document,versionNumber:version?.versionNumber,isEin:version?.isEin})}.pdf`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
      }catch(error){toast(error.message)}finally{button.disabled=false}
    }
  })
}


function invoiceModal(invoice) {
  const locked = S.role==='admin' && invoice.versionId || ['draft','void'].includes(invoice.status) || (S.role==='parent' && (invoice.payableVersion===false || !canPayChild(invoice.studentId) || invoiceHasDeletedCourse(invoice)))
  const confirmAction = S.role === 'admin' && !invoice.versionId && !['paid','void'].includes(invoice.status)
    ? `<button class="button rust" data-invoice-confirm="${invoice.id}">确认收款</button>`
    : ''
  const editAction = S.role === 'admin' && !invoice.versionId && invoice.status!=='void'
    ? `<button class="button secondary" data-invoice-edit="${invoice.id}">编辑账单</button>`
    : ''
  let emailAction='',emailHint=''
  const versionActions=`${S.role==='admin' ? `<button class="button secondary" data-invoice-versions="${invoice.id}">家长端版本</button>` : ''}${invoice.versionId ? `<button class="button secondary" data-version-download="${invoice.versionId}">下载此版本 PDF</button>` : ''}`
  if(S.role==='admin' && !['draft','void'].includes(invoice.status)) {
    try {
      const draft=invoiceEmailDraft(invoice)
      emailAction=`<button class="button secondary" data-invoice-email="${invoice.id}" data-email-version="${invoice.versionId || invoice.currentVersionId || ''}" disabled>${invoice.emailDraftCreatedAt ? '重新生成邮件草稿（附 PDF）' : '生成邮件草稿（附 PDF）'}</button>`
      emailHint=`<div class="no-print invoice-email-hint"><p class="tiny">发件人：${invoiceEmailSender}<br>收件人：${escapeHtml(draft.to)}。只创建草稿，请到 Gmail 检查后发送。</p><p class="tiny" data-gmail-status role="status">正在检查 Gmail 连接…</p><div class="admin-actions"><button class="button secondary compact-action" data-gmail-connect hidden>连接学校 Gmail</button><button class="button secondary compact-action" data-gmail-refresh hidden>检查连接</button>${isProductionConnected && !invoice.versionId ? `<button class="button secondary compact-action" data-invoice-pdf="${invoice.id}">下载 PDF</button>` : ''}</div><a data-gmail-result target="_blank" rel="noopener noreferrer" hidden>打开学校 Gmail 草稿箱</a></div>`
    } catch(error){emailHint=`<p class="tiny no-print invoice-email-hint">${escapeHtml(error.message)}</p>`}
  }
  return `<div class="modal-layer" id="modal"><div class="modal invoice-modal"><div class="modal-head no-print"><h2>账单 ${escapeHtml(invoiceDisplayNumber(invoice))}</h2><button class="icon-button" data-close>×</button></div>${invoice.versionId ? `<p class="tiny no-print invoice-version-caption">第 ${invoice.versionNumber} 版 · ${escapeHtml(formatStudentStampTime(invoice.versionCreatedAt))} · 此版本内容已固定</p>` : ''}${invoicePaper(invoice,{zelleEmail:config.zelleRecipientEmail,schoolPhone:config.schoolPhone})}<div class="invoice-payment-actions no-print">${locked ? '<p class="tiny">此账单仅供查看历史记录。</p>' : paymentPanel(invoice.total,invoice.id)}</div><div class="modal-actions no-print"><button class="button secondary" data-close>关闭</button>${editAction}${confirmAction}${emailAction}${versionActions}<button class="button primary" onclick="print()">打印 / 保存 PDF</button></div>${emailHint}</div></div>`
}

function bindInvoiceEmail() {
  const modal=$('#modal'),draftButton=modal?.querySelector('[data-invoice-email]'),status=modal?.querySelector('[data-gmail-status]')
  if(!draftButton || !status || draftButton.dataset.bound) return
  draftButton.dataset.bound='true'
  const connect=modal.querySelector('[data-gmail-connect]'),refresh=modal.querySelector('[data-gmail-refresh]'),resultLink=modal.querySelector('[data-gmail-result]')
  const check=async()=>{
    if(!isProductionConnected){status.textContent='演示模式不会连接 Gmail 或创建真实邮件草稿。';return}
    refresh.hidden=false;refresh.disabled=true;draftButton.disabled=true
    try {
      const result=await invoiceGmailStatus()
      if(!modal.isConnected) return
      status.textContent=result.connected ? `已连接 ${invoiceEmailSender}` : result.configured ? '请先连接学校 Gmail，完成一次 Google 授权。' : '请先完成学校 Gmail 的一次性配置，再连接账号。'
      connect.hidden=!result.configured;connect.textContent=result.connected ? '重新连接 Gmail' : '连接学校 Gmail';draftButton.disabled=!result.connected
    } catch(error){status.textContent=error.message}
    finally {refresh.disabled=false}
  }
  refresh.onclick=check
  connect.onclick=async()=>{
    if(connect.disabled) return
    const popup=window.open('about:blank','_blank')
    if(popup) popup.opener=null
    connect.disabled=true
    try {
      const result=await connectInvoiceGmail(),url=new URL(result.url)
      if(url.origin!=='https://accounts.google.com') throw new Error('Google 授权地址无效，请重试')
      if(popup) popup.location.replace(url.href);else window.location.assign(url.href)
      status.textContent='请在 Google 页面完成授权，返回后点击“检查连接”。'
    } catch(error){popup?.close();status.textContent=error.message}
    finally {connect.disabled=false}
  }
  draftButton.onclick=async()=>{
    if(draftButton.disabled || !isProductionConnected) return
    draftButton.disabled=true;status.textContent='正在生成 PDF 并创建 Gmail 草稿…'
    try {
      const invoice=availableInvoices().find(item=>item.id===draftButton.dataset.invoiceEmail)
      const requestKey=`glimmer-invoice-draft:${invoice.id}:${draftButton.dataset.emailVersion || invoice.revision || 1}`
      let requestId=sessionStorage.getItem(requestKey)
      if(!requestId){requestId=crypto.randomUUID();sessionStorage.setItem(requestKey,requestId)}
      const result=await createInvoiceEmailDraft(draftButton.dataset.invoiceEmail,requestId,draftButton.dataset.emailVersion || null)
      sessionStorage.removeItem(requestKey)
      invoice.emailDraftCreatedAt ||= new Date().toISOString();invoice.lastDraftRevision=result.revision || invoice.revision || 1
      draftButton.textContent='重新生成邮件草稿（附 PDF）'
      render()
      status.textContent=result.created ? '邮件草稿已生成，已附上 PDF。请到学校 Gmail 检查后发送。' : '这张账单的草稿已经生成，未重复创建。请到学校 Gmail 查看。'
      resultLink.href=result.url;resultLink.hidden=false
    } catch(error){status.textContent=error.message;if(error.status===428) connect.hidden=false}
    finally {draftButton.disabled=false}
  }
  const pdfButton=modal.querySelector('[data-invoice-pdf]')
  if(pdfButton) pdfButton.onclick=async()=>{
    if(pdfButton.disabled) return
    pdfButton.disabled=true
    try {
      const blob=await downloadInvoicePdf(pdfButton.dataset.invoicePdf),url=URL.createObjectURL(blob),link=document.createElement('a')
      const invoice=availableInvoices().find(item=>item.id===pdfButton.dataset.invoicePdf)
      link.href=url;link.download=`Invoice-${invoiceDisplayNumber(invoice)}.pdf`;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
    } catch(error){status.textContent=error.message}
    finally {pdfButton.disabled=false}
  }
  void check()
}

function invoiceEditModal(invoice) {
  invoice.items?.forEach(item=>{item.id ||= crypto.randomUUID()})
  const ctx={invoiceId:invoice.id,revision:invoice.revision || 1,rows:invoiceEditorRows(invoice),baselineIds:new Set((invoice.items || []).map(item=>item.id).filter(Boolean)),
    label:invoice.item || 'Invoice',due:invoice.due || '',notes:invoice.billingNotes || '',showEin:Boolean(invoice.snapshot?.show_ein),paidCents:Math.round((invoice.paid || 0)*100),creditCents:Math.round((invoice.credit || 0)*100),requestId:crypto.randomUUID(),error:''}
  S.invoiceEditor=ctx
  return invoiceEditorMarkup(ctx)
}

function invoiceEditorMarkup(ctx) {
  const invoice=availableInvoices().find(item=>item.id===ctx.invoiceId)
  const visible=ctx.rows.filter(row=>!row.excluded),removed=ctx.rows.filter(row=>row.excluded)
  const total=visible.reduce((sum,row)=>sum+row.amount_cents,0)-ctx.creditCents
  const rows=visible.map(row=>[`<textarea class="field-input" rows="2" required maxlength="500" data-edit-description="${row.id}" aria-label="收费项目名称（英文）">${escapeHtml(row.description)}</textarea>`,
    `<input class="field-input" required maxlength="80" data-edit-period="${row.id}" aria-label="账期（英文）" value="${escapeHtml(row.billing_period)}">`,
    `<input class="field-input" type="number" min="0" max="21474836.47" step="0.01" required data-edit-amount="${row.id}" aria-label="金额（美元）" value="${(row.amount_cents/100).toFixed(2)}">`,
    `<button class="button secondary compact-action" type="button" data-edit-remove="${row.id}">移除</button>`])
  return `<div class="modal-layer" id="modal"><div class="modal invoice-preview-modal"><div class="modal-head"><div><h2>编辑账单 ${escapeHtml(invoiceDisplayNumber(invoice))}</h2><p class="tiny">第 ${ctx.revision} 版 · 每次保存均保留修改记录</p></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form invoice-detail-editor" id="invoice-edit-form"><input type="hidden" id="invoice-edit-id" value="${ctx.invoiceId}">
    <div class="order-box"><div><span>家长 / 学生</span><b>${escapeHtml(invoice.parent)} · ${escapeHtml(invoice.student)}</b></div><div><span>已收款</span><b>${usd(ctx.paidCents/100)}</b></div></div>
    <label>账单说明<input class="field-input" id="invoice-edit-label" required maxlength="300" value="${escapeHtml(ctx.label)}"></label>
    ${table(rows,['收费项目（英文）','账期（英文）','金额（美元）','操作'])}<button class="button secondary" type="button" data-edit-add>＋ 新增收费项目</button>
    ${removed.length ? `<details class="invoice-removed-items"><summary>已移除项目（${removed.length}）</summary>${removed.map(row=>`<div><span>${escapeHtml(row.description)}</span><button class="button secondary compact-action" type="button" data-edit-restore="${row.id}">恢复</button></div>`).join('')}</details>` : ''}
    ${ctx.creditCents ? `<p class="tiny">已使用账户抵扣：${usd(ctx.creditCents/100)}，保存时继续保留。</p>` : ''}<div class="combined-invoice-total"><span>合计</span><strong data-invoice-edit-total>${usd(total/100)}</strong></div>
    <div class="form-grid"><label>付款截止日期<input class="field-input" type="date" id="invoice-edit-due" value="${escapeHtml(ctx.due)}"></label><label>账单备注（英文）<input class="field-input" id="invoice-edit-notes" maxlength="2000" value="${escapeHtml(ctx.notes)}"></label></div>
    <label class="checkbox-label"><input type="checkbox" id="invoice-edit-ein" ${ctx.showEin?'checked':''}> 显示 EIN</label><p class="tiny">普通修改版会自动公开并用于付款，旧版取消公开。勾选 EIN 会生成独立公开参考版，保留原付款设置。已收款保留；新总额不能低于已收款金额。</p>
    <p id="invoice-edit-error" role="alert">${escapeHtml(ctx.error)}</p><div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存账单明细</button></div></form></div></div>`
}

function readInvoiceEditorForm(ctx,skipId='') {
  ctx.rows=ctx.rows.map(row=>{
    if(row.excluded || row.id===skipId) return row
    return {...row,description:validateInvoiceEnglish($(`[data-edit-description="${row.id}"]`)?.value || ''),billing_period:validateInvoiceEnglish($(`[data-edit-period="${row.id}"]`)?.value || '',{maxLength:80}),amount_cents:invoiceAmountCents($(`[data-edit-amount="${row.id}"]`)?.value)}
  })
  ctx.label=$('#invoice-edit-label').value.trim();ctx.due=$('#invoice-edit-due').value
  ctx.notes=validateInvoiceEnglish($('#invoice-edit-notes').value,{allowEmpty:true,maxLength:2000});ctx.showEin=$('#invoice-edit-ein').checked
}

function bindInvoiceEditor() {
  const form=$('#invoice-edit-form'),ctx=S.invoiceEditor
  if(!form || !ctx || form.dataset.bound) return
  form.dataset.bound='true'
  const redraw=()=>{$('#modal').outerHTML=invoiceEditorMarkup(ctx);modalBind()}
  form.querySelectorAll('[data-edit-amount],[data-edit-description],[data-edit-period]').forEach(input=>input.oninput=()=>{
    try {readInvoiceEditorForm(ctx);const result=validateInvoiceRows(ctx.rows,ctx.paidCents,ctx.creditCents);$('[data-invoice-edit-total]').textContent=usd(result.total/100);$('#invoice-edit-error').textContent=''}
    catch(error){$('#invoice-edit-error').textContent=error.message}
  })
  $('[data-edit-add]').onclick=()=>{try{readInvoiceEditorForm(ctx);if(ctx.rows.length>=400)throw new Error('账单明细最多 400 项');ctx.rows.push({id:crypto.randomUUID(),description:'Additional Charge',billing_period:'One-time',amount_cents:0,excluded:false});redraw()}catch(error){$('#invoice-edit-error').textContent=error.message}}
  form.querySelectorAll('[data-edit-remove]').forEach(button=>button.onclick=()=>{
    try {const id=button.dataset.editRemove;readInvoiceEditorForm(ctx,id);if(ctx.baselineIds.has(id))ctx.rows.find(row=>row.id===id).excluded=true;else ctx.rows=ctx.rows.filter(row=>row.id!==id);redraw()}
    catch(error){$('#invoice-edit-error').textContent=error.message}
  })
  form.querySelectorAll('[data-edit-restore]').forEach(button=>button.onclick=()=>{try{readInvoiceEditorForm(ctx);ctx.rows.find(row=>row.id===button.dataset.editRestore).excluded=false;redraw()}catch(error){$('#invoice-edit-error').textContent=error.message}})
}


function paymentConfirmModal(invoice) {
  const balance = Math.max(0, (invoice?.total || 0) - (invoice?.paid || 0))
  const breakdownRows = invoiceLineItems(invoice)
    .map((item) => `<div><span>${item.description}</span><b>${usd(item.amount || 0)}</b></div>`)
    .join('')
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><div><span class="eyebrow">${sectionLabel("PAYMENT")}</span><h2>确认收款</h2></div><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="payment-confirm-form" onsubmit="return false">
      <input type="hidden" id="payment-invoice-id" value="${invoice?.id || ''}">
      <input type="hidden" id="payment-request-id" value="${crypto.randomUUID()}">
      <input type="hidden" id="payment-return-role" value="${S.role}">
      <input type="hidden" id="payment-return-page" value="${S.page}">
      <div class="order-box">
        <div><span>账单</span><b>${escapeHtml(invoiceDisplayNumber(invoice))}</b></div>
        <div><span>账期</span><b>${invoicePeriodLabel(invoice)}</b></div>
        <div><span>总金额</span><b>${usd(invoice?.total || 0)}</b></div>
        <div><span>已付</span><b>${usd(invoice?.paid || 0)}</b></div>
        <div><span>剩余</span><b>${usd(balance)}</b></div>
      </div>
      <div class="order-box invoice-breakdown">
        <h3>费用明细</h3>
        ${breakdownRows}
      </div>
      <label>本次收款金额<input class="field-input" id="payment-amount" type="number" min="0.01" max="${balance}" step="0.01" value="${balance.toFixed(2)}" required></label>
      <label>付款流水号 / 确认号<input class="field-input" id="payment-reference" placeholder="银行确认号、转账流水号或邮件编号…"></label>
      <label>备注<textarea class="demo-textarea" id="payment-note" placeholder="例如：银行邮件导入、家长分笔付款、第 1 笔付款"></textarea></label>
      <p class="tiny">如果本次金额小于剩余金额，账单会标记为部分付款；付清后才会显示 确认入班。</p>
      <p id="payment-confirm-error" role="alert"></p><div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="button" data-payment-confirm-submit>确认这笔收款</button></div>
    </form></div></div>`
}

function toast(text) {
  const element = document.createElement('div')
  element.className = 'toast'
  element.textContent = '✓ ' + errorLabel(text)
  document.body.append(element)
  setTimeout(() => element.remove(), 2400)
}

function syncDemoUrl() {
  if (isProductionConnected) return
  const nextUrl = new URL(window.location.href)
  nextUrl.searchParams.set('role', S.role)
  nextUrl.searchParams.set('page', S.page)
  window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`)
}

function assignDemoStudentNumbers() {
  S.studentNumberSequence=Math.max(S.studentNumberSequence || 0,...S.students.map(student=>Number(student.studentNumber?.match(/^GGA-(\d+)$/)?.[1]) || 0))
  for(const student of S.students) if(!student.studentNumber) student.studentNumber='GGA-'+String(++S.studentNumberSequence).padStart(6,'0')
}

function render() {
  if(!isProductionConnected){assignDemoStudentNumbers();captureDemoInvoiceVersions()}
  applyLocalRouteOverride()
  S.page=availablePortalPage(S.page,featureContext())
  if(S.role==='parent'&&S.user&&parentProfileVisitPending(ownParentProfile()))S.page='parent-profile'
  saveDemoState()
  root.innerHTML = shell()
  bind()
}

document.addEventListener('click', (event) => {
  const paymentSubmit = event.target.closest?.('[data-payment-confirm-submit]')
  if (paymentSubmit) {
    event.preventDefault()
    event.stopImmediatePropagation()
    handlePaymentConfirmSubmit(event)
    return
  }

  const invoiceConfirm = event.target.closest?.('[data-invoice-confirm]')
  if (invoiceConfirm) {
    event.preventDefault()
    event.stopImmediatePropagation()
    const invoice = availableInvoices().find((item) => item.id === invoiceConfirm.dataset.invoiceConfirm)
    if (!invoice) return toast('找不到这张账单')
    $('#modal')?.remove()
    document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice))
    modalBind()
    return
  }

  const appConfirm = event.target.closest?.('[data-app-action]')
  if (appConfirm?.dataset.appAction?.endsWith(':confirm')) {
    event.preventDefault()
    event.stopImmediatePropagation()
    updateApplication(appConfirm.dataset.appAction)
  }
}, true)

function bind() {
  $$('[data-trial-decision]').forEach(button=>button.onclick=()=>resolveTrialDecision(button))
  bindAdminOverviewDimensions()
  $$('[data-recent-application-page]').forEach(button=>button.onclick=()=>{S.adminRecentApplicationPage=Number(button.dataset.recentApplicationPage);render()})
  $('#find-profile-continue')?.addEventListener('click',()=>$('#profile-continue-section')?.scrollIntoView({behavior:'smooth',block:'center'}))
  $('#school-invitation-form')?.addEventListener('submit',handleSchoolInvitationSubmit)
  $('#school-invitation-search')?.addEventListener('submit',event=>{event.preventDefault();S.schoolInvitationQuery=$('#school-invitation-query').value;S.schoolInvitationPage=0;render()})
  $('#school-invitation-state')?.addEventListener('change',event=>{S.schoolInvitationState=event.target.value;S.schoolInvitationPage=0;render()})
  $$('[data-school-invitation-page]').forEach(button=>button.onclick=()=>{S.schoolInvitationPage=Number(button.dataset.schoolInvitationPage);render()})
  $('[data-refresh-school-invitations]')?.addEventListener('click',()=>performSchoolInvitation(async()=>{}))
  $$('[data-send-school-invitation]').forEach(button=>button.onclick=()=>{
    const item=S.schoolParentInvitations.find(item=>item.id===button.dataset.sendSchoolInvitation)
    if(!item || !window.confirm(`向 ${item.email} 发送家长注册邀请邮件？`))return
    performSchoolInvitation(async()=>{
      if(isProductionConnected)await sendSchoolParentInvitation(item.id)
      else Object.assign(item,{state:'sent',sent_at:new Date().toISOString(),send_count:(item.send_count || 0)+1})
      toast(isProductionConnected?'注册邀请已发送':'本地演示：邀请状态已更新，没有发送邮件')
    })
  })
  $('[data-billing-history-scroll]')?.addEventListener('click',()=>$('#recent-transactions')?.scrollIntoView({behavior:'smooth',block:'start'}))
  $$('[data-student-timetable]').forEach(button=>button.onclick=()=>showStudentTimetable(button.dataset.studentTimetable))
  const transactionSearch=event=>{
    if(event.isComposing)return
    const position=event.target.selectionStart,value=event.target.value
    S.billingTransactionQuery=value;S.billingTransactionPage=0;render()
    const input=$('#transaction-student-search');input?.focus();if(position!=null)input?.setSelectionRange(position,position)
  }
  $('#transaction-student-search')?.addEventListener('input',transactionSearch)
  $('#transaction-student-search')?.addEventListener('compositionend',transactionSearch)
  $('#transaction-payment-status')?.addEventListener('change',event=>{S.billingTransactionStatus=event.target.value;S.billingTransactionPage=0;render()})
  $$('[data-transaction-page]').forEach(button=>button.onclick=()=>{S.billingTransactionPage=Math.max(0,S.billingTransactionPage+(button.dataset.transactionPage==='next'?1:-1));render()})
  bindApplicationCarousels()
  bindInvoiceVersions()
  bindAdminCourseChanges()
  bindTransportLogoFallback()
  const updateChildSearch=event=>{
    if(event.isComposing) return
    const input=event.target,start=input.selectionStart,end=input.selectionEnd
    S.adminChildSearch=input.value;S.adminChildPage=0
    render()
    const replacement=$('#admin-child-search')
    replacement?.focus()
    try {replacement?.setSelectionRange(start,end)} catch {}
  }
  $('#admin-child-search')?.addEventListener('input',updateChildSearch)
  $('#admin-child-search')?.addEventListener('compositionend',updateChildSearch)
  $('#admin-child-pending-only')?.addEventListener('change',event=>{
    S.adminChildPendingOnly=event.target.checked;S.adminChildPage=0
    render()
  })
  $$('[data-admin-child-page]').forEach(button=>button.onclick=()=>{
    S.adminChildPage=Math.max(0,S.adminChildPage+(button.dataset.adminChildPage==='next' ? 1 : -1))
    render()
  })
  $$('[data-application-view]').forEach(button=>button.onclick=()=>{
    if(S.role!=='admin' || !['children','courses','transport'].includes(button.dataset.applicationView)) return
    S.adminApplicationView=button.dataset.applicationView
    render()
  })
  $$('[data-request-group]').forEach(button=>button.onclick=()=>{
    if(S.role!=='admin') return
    const kind=button.dataset.requestGroupKind,key=button.dataset.requestGroup
    if(kind==='school') S.transportSchoolFilter=key
    else if(kind==='camp') S.adminCampApplicationCourseId=key
    else if(kind==='course') S.adminApplicationCourseId=key
    else return
    render()
  })
  $$('[data-admin-student-open]').forEach(button=>button.onclick=()=>openAdminStudent(button.dataset.adminStudentOpen))
  $$('[data-student-stamps]').forEach(button => button.onclick=()=>{button.disabled=true;void loadAdminStudentStamps(button.dataset.studentStamps,Boolean(S.studentStampCache[button.dataset.studentStamps]?.items.length))})
  $$('[data-student-stamp-page]').forEach(button => button.onclick=()=>{
    const studentId=button.dataset.studentStampPage,cache=S.studentStampCache[studentId]
    if(!cache || cache.loading) return
    if(button.dataset.direction==='previous') cache.page=Math.max(0,(cache.page || 0)-1)
    else if(((cache.page || 0)+1)*5<cache.items.length) cache.page=(cache.page || 0)+1
    else {button.disabled=true;void loadAdminStudentStamps(studentId,true);return}
    render()
  })
  const stampStudentId=$('[data-student-audit]')?.dataset.studentAudit
  if(S.role==='admin' && ['applications','enrollments'].includes(S.page) && stampStudentId && !S.studentStampCache[stampStudentId]) void loadAdminStudentStamps(stampStudentId)
  $$('[data-child-delete]').forEach(button => button.onclick = () => openChildDeletion(button.dataset.childDelete))
  bindEmergencyContactEditors()
  $('#parent-emergency-form')?.addEventListener('submit',handleEmergencyContactsSubmit)
  $('#parent-profile-reviewed')?.addEventListener('click',async event=>{
    const button=event.currentTarget
    button.disabled=true
    try {
      ownParentProfile().parent_profile_viewed_at=isProductionConnected?await markMyParentProfileViewed():new Date().toISOString()
      S.page='home';render()
    }catch(error){toast(error.message || '暂时无法保存浏览状态，请重试');button.disabled=false}
  })
  $('#complete-parent-profile')?.addEventListener('click',() => {
    const missing = parentProfileMissingFields(ownParentProfile())
    const input = $(missing.includes('姓名') ? '#parent-profile-name' : missing.includes('电话') ? '#parent-profile-phone' : '#parent-profile-submit')
    input?.scrollIntoView({behavior:'smooth',block:'center'}); input?.focus()
  })
  if ($('#parent-profile-form')) {
    for (const [label,id] of [['姓名','parent-profile-name'],['电话','parent-profile-phone'],['邮箱','parent-profile-email']]) {
      if (parentProfileMissingFields(ownParentProfile()).includes(label)) { $('#'+id)?.classList.add('required-field-missing'); $('#'+id)?.setAttribute('aria-invalid','true') }
    }
  }
  $$('[data-parent-remove]').forEach(button => button.onclick = () => {
    document.body.insertAdjacentHTML('beforeend', removeSharedParentModal(button.dataset.parentRemove))
    modalBind()
  })
  $$('.parent-permission-form').forEach(form => form.addEventListener('submit', handleParentPermissionSubmit))
  $('#parent-invitation-email')?.addEventListener('change', event => {
    const account = S.parentSharingAccounts.find(item => item.email === event.target.value.trim().toLowerCase())
    $('#parent-invitation-permission').value = account?.permission || 'view'
  })
  $('#parent-profile-form')?.addEventListener('submit', handleParentProfileSubmit)
  $('#parent-profile-form')?.addEventListener('reset', () => { resetParentAvatarDraft(); updateParentAvatarPreview() })
  $('#parent-invitation-form')?.addEventListener('submit', handleParentInvitationSubmit)
  $$('[data-parent-invite-accept]').forEach(button => button.onclick = () => acceptParentInvitation(button.dataset.parentInviteAccept, button))
  $('#parent-avatar-file')?.addEventListener('change', handleParentAvatarChange)
  $('#parent-avatar-remove')?.addEventListener('click', () => {
    if (S.parentProfileSaving) return
    resetParentAvatarDraft(); S.parentAvatarDraft = { remove: true }; $('#parent-avatar-file').value = ''; updateParentAvatarPreview()
  })
  updateParentAvatarPreview()
  $('#portal-role')?.addEventListener('change', async (event) => {
    const nextRole = event.target.value
    if (!S.roles.includes(nextRole)) return
    const previousRole = S.role
    resetParentAvatarDraft()
    S.role = nextRole
    S.page = defaultPageForRole(nextRole)
    S.thread = ''
    syncDemoUrl()
    S.loading = true
    render()
    try { if (isProductionConnected) await refreshRemoteData() }
    catch (error) { S.role = previousRole; S.page = defaultPageForRole(previousRole); toast(error.message) }
    finally { S.loading = false; render() }
  })
  $('[data-auth-mode]')?.addEventListener('click', (event) => {
    S.authMode = event.currentTarget.dataset.authMode
    render()
  })
  $('#auth-form')?.addEventListener('submit', handleAuthSubmit)
  $('#registration-settings-form')?.addEventListener('submit',async(event)=>{
    event.preventDefault()
    if(S.registrationSaving)return
    const open=$('#registration-open').checked
    S.registrationSaving=true;S.registrationError='';render()
    try {
      S.registrationSettings.open=isProductionConnected ? await setRegistrationOpen(open) : open
      toast(open?'已开放新账号注册':'已关闭新账号注册，已有账号可继续登录')
    } catch(error){S.registrationError=error.message || '保存失败，请重试'}
    finally{S.registrationSaving=false;render()}
  })
  $('#teacher-self-profile-form')?.addEventListener('submit', handleMyTeacherProfileSubmit)
  $('[data-student-credits]')?.addEventListener('click',()=>showStudentCreditModal())
  $('[data-google-auth]')?.addEventListener('click', handleGoogleAuth)
  $$('[data-sign-out]').forEach((button) => button.addEventListener('click', handleSignOut))
  $$('[data-page]').forEach((button) => button.onclick = () => { resetParentAvatarDraft(); S.page = button.dataset.page; render(); if (S.role === 'parent' && S.user && (parentProfileNeedsCompletion(ownParentProfile()) || parentProfileVisitPending(ownParentProfile()))) $('.profile-required-alert')?.scrollIntoView({behavior:'smooth',block:'start'}) })
  $$('[data-toast]').forEach((button) => button.onclick = () => toast(button.dataset.toast))
  $('[data-menu]')?.addEventListener('click', () => $('.sidebar').classList.toggle('open'))
  $$('[data-thread]').forEach((button) => button.onclick = () => { S.thread = button.dataset.thread; render() })
  $$('[data-home-notice-thread]').forEach(button=>button.onclick=()=>{S.thread=button.dataset.homeNoticeThread;S.page='messages';render()})
  $('#term-filter')?.addEventListener('change', (event) => {
    S.termFilter = event.target.value
    S.transportSchoolFilter = ''
    S.adminChildPage = 0
    S.adminStudentPage = 0
    render()
  })
  $('.composer')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    const input = $('#msg')
    const body = input.value.trim()
    if (!body) return
    const activeThreadIsCourse = String(S.thread || '').startsWith('course:')
    if (activeThreadIsCourse && courseIsDeleted(courseById(S.thread.replace('course:', '')))) return toast('课程已删除，消息操作已关闭')
    if (isProductionConnected) {
      try {
        if (activeThreadIsCourse) {
          await sendCourseMessage({ courseId: S.thread.replace('course:', ''), body, senderRole: S.role })
        } else {
          const parentId = S.role === 'admin' ? String(S.thread || '').replace(/^admin:/, '') : S.user?.id
          await sendPortalMessage({ parentId, body, senderRole: S.role })
        }
        await refreshRemoteData()
        render()
      } catch (error) {
        toast(error.message || '消息发送失败')
      }
    } else {
      if (!S.thread && S.role === 'parent') S.thread = adminMessageThreadId()
      S.messages.push([S.thread, classMessageSenderName(), '刚刚', body, 1, S.role, S.user?.id,new Date().toISOString()])
      render()
    }
  })
  $('#homework-form')?.addEventListener('submit', handleHomeworkSubmit)
  $('#homework-form')?.addEventListener('input', () => { $('#homework-form').dataset.dirty = 'true' })
  $('#homework-due')?.addEventListener('click', event => { try { event.currentTarget.showPicker?.() } catch {} })
  $('#homework-files')?.addEventListener('change', () => {
    $('#homework-form').dataset.dirty = 'true'
    const files = Array.from($('#homework-files').files || [])
    $('#homework-selected-files').textContent = files.map(file => file.name).join('、')
    if (files.length) { try { validateHomeworkFiles(files) } catch (error) { toast(error.message) } }
  })
  $$('[data-homework-download]').forEach(button => button.onclick = () => handleHomeworkDownload(button.dataset.homeworkDownload, button))
  $('#course-search')?.addEventListener('input', (event) => {
    catalogFilters().query = event.target.value
    filterCourses()
  })
  $('#show-deleted-courses')?.addEventListener('change', (event) => {
    if (S.role !== 'admin') return
    catalogFilters().showDeleted = event.target.checked
    render()
  })
  $('#course-category-filter')?.addEventListener('change', (event) => {
    catalogFilters().category = event.target.value
    filterCourses()
  })
  $('#course-student-filter')?.addEventListener('change', (event) => {
    S.courseStudentFilter = event.target.value
    S.applicationStudentId = event.target.value
    filterCourses()
  })
  $('#course-grade-filter')?.addEventListener('change', (event) => {
    catalogFilters().grade = event.target.value
    filterCourses()
  })
  $('#course-card-sort')?.addEventListener('change', (event) => {
    catalogFilters().sort = event.target.value
    filterCourses()
  })
  filterCourses()
  const summaryControls = [['enrollment-name-filter', 'name', 'input'], ['enrollment-grade-filter', 'grade', 'change'], ['enrollment-sort', 'sort', 'change']]
  summaryControls.forEach(([id, key, eventName]) => {
    $(`#${id}`)?.addEventListener(eventName, (event) => {
      S.enrollmentFilters[catalogKey()][key] = event.target.value
      S.enrollmentPages[catalogKey()]=0
      filterEnrollmentSummary()
    })
  })
  filterEnrollmentSummary()
  $$('[data-enrollment-page]').forEach(button=>button.onclick=()=>{S.enrollmentPages[catalogKey()]+=(button.dataset.enrollmentPage==='next'?1:-1);filterEnrollmentSummary()})
  $$('[data-course-roster]').forEach(button=>button.onclick=()=>showCourseStudentList(button.dataset.courseRoster))
  $$('[data-apply]').forEach((button) => button.onclick = () => {
    if(isCamp(courseById(button.dataset.apply)) && !parentPageEnabled('camp'))return
    if (!requireParentProfileForAction()) return
    if (activeChildren().length && !activeChildren().some(child => canEditChild(child.id))) return toast('当前权限不允许申请或调整课程')
    if (!activeChildren().length) {
      S.page = 'children'
      render()
      toast('请先添加孩子档案')
      return
    }
    const course = courseById(button.dataset.apply)
    if (!course || courseIsDeleted(course)) return toast('课程不存在或已删除')
    document.body.insertAdjacentHTML('beforeend', applicationModal(course))
    modalBind(course)
  })
  $('[data-child-new]')?.addEventListener('click', () => {
    if (!requireParentProfileForAction()) return
    document.body.insertAdjacentHTML('beforeend', studentModal())
    modalBind()
  })
  $$('[data-child-edit]').forEach((button) => button.onclick = () => {
    const student = S.students.find((item) => item.id === button.dataset.childEdit)
    document.body.insertAdjacentHTML('beforeend', studentModal(student))
    modalBind()
  })
  $$('[data-child-course]').forEach((button) => button.onclick = () => {
    const student = S.students.find(child => child.id === button.dataset.childCourse)
    if (studentNeedsTermReview(student)) return openStudentTermReview(student)
    S.applicationStudentId = button.dataset.childCourse
    S.courseStudentFilter = button.dataset.childCourse
    S.page = 'courses'
    render()
    toast('请选择要添加的课程')
  })
  $$('[data-child-transport]').forEach((button) => button.onclick = () => {
    const student = S.students.find(child => child.id === button.dataset.childTransport)
    if (canEditChild(student?.id) && studentNeedsTermReview(student)) return openStudentTermReview(student)
    S.transportStudentId = button.dataset.childTransport
    S.page = 'transport'
    render()
  })
  $('[data-course-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', courseModal(S.page === 'camp' ? { cat: 'Camp' } : {}))
    modalBind()
  })
  $('[data-destination-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', transportDestinationModal())
    modalBind()
  })
  $$('[data-course-edit]').forEach((button) => button.onclick = () => {
    const course = courseById(button.dataset.courseEdit)
    if (!course || courseIsDeleted(course)) return toast('已删除课程不可编辑或重新开放')
    document.body.insertAdjacentHTML('beforeend', courseModal(course))
    modalBind()
  })
  $$('[data-course-toggle]').forEach((button) => button.onclick = () => toggleCourseRegistration(button.dataset.courseToggle))
  $('[data-teacher-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', teacherModal())
    modalBind()
  })
  $$('[data-teacher-edit]').forEach((button) => button.onclick = () => {
    if (S.role !== 'admin') return
    const teacher = S.teachers.find((item) => item.id === button.dataset.teacherEdit)
    if (!teacher) return toast('找不到这位老师，请刷新后重试')
    document.body.insertAdjacentHTML('beforeend', teacherModal(teacher))
    modalBind()
  })
  $$('[data-teacher-invite]').forEach((button) => button.onclick = () => inviteTeacher(button.dataset.teacherInvite, button))
  $('[data-term-new]')?.addEventListener('click', () => {
    document.body.insertAdjacentHTML('beforeend', termModal())
    modalBind()
  })
  $$('[data-term-edit]').forEach((button) => button.onclick = () => {
    const term = availableTerms().find((item) => item.id === button.dataset.termEdit)
    document.body.insertAdjacentHTML('beforeend', termModal(term))
    modalBind()
  })
  $$('[data-term-active]').forEach((button) => button.onclick = () => setActiveTerm(button.dataset.termActive))
  $('#course-form')?.addEventListener('submit', handleCourseSubmit)
  $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit)
  $('#term-form')?.addEventListener('submit', handleTermSubmit)
  $('#student-form')?.addEventListener('submit', handleStudentSubmit)
  $('#payment-confirm-form')?.addEventListener('submit', handlePaymentConfirmSubmit)
  $('#invoice-edit-form')?.addEventListener('submit', handleInvoiceEditSubmit)
  $('[data-payment-confirm-submit]')?.addEventListener('click', handlePaymentConfirmSubmit)
  $('#transport-form')?.addEventListener('submit', handleTransportSubmit)
  $('#transport-destination-form')?.addEventListener('submit', handleTransportDestinationSubmit)
  $('#transport-destination')?.addEventListener('change', updateTransportPrice)
  $('#transport-student')?.addEventListener('change', (event) => {
    S.transportStudentId = event.target.value
    S.transportFeedback = ''
    render()
  })
  updateTransportPrice()
  $$('[data-invoice]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.invoice)
    document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice))
    modalBind()
  })
  $$('[data-combined-invoice]').forEach((button) => button.onclick = () => createCombinedInvoice(button.dataset.combinedInvoice))
  $$('[data-admin-child]').forEach((button) => button.onclick = () => {
    S.adminChildKey = button.dataset.adminChild
    render()
  })
  const updateStudentSearch=event=>{
    if(event.isComposing)return
    const input=event.target,start=input.selectionStart,end=input.selectionEnd
    S.adminStudentFilters.query=input.value;S.adminStudentPage=0;render()
    const replacement=$('#student-search');replacement?.focus();try{replacement?.setSelectionRange(start,end)}catch{}
  }
  $('#student-search')?.addEventListener('input',updateStudentSearch)
  $('#student-search')?.addEventListener('compositionend',updateStudentSearch)
  for(const [id,key] of [['student-chinese-grade','chineseGrade'],['student-public-grade','publicGrade'],['student-public-school','school']])$('#'+id)?.addEventListener('change',event=>{S.adminStudentFilters[key]=event.target.value;S.adminStudentPage=0;render()})
  $('#student-registered-only')?.addEventListener('change',event=>{S.adminStudentRegisteredOnly=event.target.checked;S.adminStudentPage=0;render()})
  $$('[data-student-page]').forEach(button=>button.onclick=()=>{S.adminStudentPage=Math.max(0,S.adminStudentPage+(button.dataset.studentPage==='next'?1:-1));render()})
  $('#show-deleted-students')?.addEventListener('change', (event) => {
    S.adminShowDeletedStudents = event.target.checked
    S.adminChildPage = 0
    S.adminStudentPage = 0
    render()
  })
  $$('[data-pay]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.pay)
    document.body.insertAdjacentHTML('beforeend', invoiceModal(invoice))
    modalBind()
  })
  $$('[data-app-action]').forEach((button) => button.onclick = () => updateApplication(button.dataset.appAction))
  $$('[data-course-drop]').forEach(button=>button.onclick=()=>openCourseDrop(button.dataset.courseDrop))
  $$('[data-parent-withdraw]').forEach(button => button.onclick = () => openParentWithdrawal(button.dataset.parentWithdraw))
  $$('[data-parent-resubmit]').forEach(button => button.onclick = () => {
    const [kind,id]=button.dataset.parentResubmit.split(':')
    const request=(kind==='course' ? S.applications : S.transportRequests).find(item=>item.id===id)
    if(!request || !canEditChild(request.studentId)) return
    if(kind==='transport'){S.transportStudentId=request.studentId;S.page='transport'}
    else {S.applicationStudentId=request.studentId;S.courseStudentFilter=request.studentId;S.page=request.courseIds.every(courseId=>isCamp(courseById(courseId))) ? 'camp' : 'courses'}
    render();toast(kind==='course' ? '请选择课程后重新提交，原撤回记录会保留' : '请确认校车信息后重新提交，原撤回记录会保留')
  })
  $('[data-request-history-more]')?.addEventListener('click',()=>readParentRequestHistory(true))
  $('[data-request-history-retry]')?.addEventListener('click',()=>readParentRequestHistory())
  if(S.role==='parent' && S.page==='my-applications' && isProductionConnected && !S.requestHistoryLoaded && !S.requestHistoryBusy) readParentRequestHistory()
  $$('[data-save-admin-note]').forEach((button) => button.onclick = () => saveAdminNote(button.dataset.saveAdminNote))
  $$('[data-save-student-admin-note]').forEach(button=>button.onclick=()=>savePrivateStudentNote(button))
  $$('[data-invoice-confirm]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.invoiceConfirm)
    if (!invoice) return toast('找不到这张账单')
    $('#modal')?.remove()
    document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice))
    modalBind()
  })
  $$('[data-invoice-edit]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.invoiceEdit)
    if (!invoice) return toast('找不到这张账单')
    $('#modal')?.remove()
    document.body.insertAdjacentHTML('beforeend', invoiceEditModal(invoice))
    modalBind()
  })
  $$('[data-transport-action]').forEach((button) => button.onclick = () => updateTransportRequest(button.dataset.transportAction))
  $$('[data-transport-cancel]').forEach(button=>button.onclick=()=>openTransportSeatCancellation(button.dataset.transportCancel))
  $('[data-transport-xls]')?.addEventListener('click', exportTransportPickupXls)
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
      tuition: courseSemesterTuition(course),
      monthly_tuition: coursePricing(course).monthly,
      billing_months: course.billingMonths || 4.5,
      ...Object.fromEntries(courseFeeTypes.flatMap(({key})=>[[key+'_fee',course[key+'Fee'] || 0],[key+'_fee_required',course[key+'FeeRequired']===true]])),
      status: course.status || 'open'
    })),
    teachers: S.teachers.map((teacher) => ({
      id: teacher.id,
      full_name: teacher.full_name,
      preferred_name: teacher.preferred_name || '',
      email: teacher.email,
      phone: teacher.phone || '',
      wechat: teacher.wechat || '',
      active: teacher.active
    })),
    students: S.students.map((student) => ({
      id: student.id,
      student_number: student.studentNumber || '',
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
      period_key: invoice.periodKey,
      period_label: invoice.periodLabel,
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

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function exportTransportPickupXls() {
  const rows = S.transportRequests
    .filter(request=>['approved','active'].includes(request.status) && !request.supersededAt && transportRequestPaid(request))
    .sort((a, b) => (a.schoolName || '').localeCompare(b.schoolName || '') || (a.student || '').localeCompare(b.student || ''))
    .map((request) => ({
      学校: request.schoolName || '学校待填',
      孩子: request.student,
      家长: request.parent,
      类型: request.serviceType,
      说明: request.scheduleNote || '',
      付款: '已付清'
    }))
  if (!rows.length) {
    toast('暂无已付清的校车学生可导出')
    return
  }
  const headers = Object.keys(rows[0])
  const html = `\uFEFF<html><head><meta charset="UTF-8"></head><body><table border="1"><thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`
  downloadTextFile(`transport-pickup-${new Date().toISOString().slice(0, 10)}.xls`, html, 'application/vnd.ms-excel;charset=utf-8')
  toast('校车名单 XLS 已导出')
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

function localCourseDeletionSummary(course) {
  const enrolled = S.enrollments.filter((item) => item.courseId === course.id && (item.status || 'active') === 'active')
  const applicants = S.applications.filter((item) => item.courseIds.includes(course.id))
  return {
    id: course.id, title: course.title,
    enrolledCount: new Set(enrolled.map((item) => item.studentId || item.student || item.id)).size,
    applicantCount: new Set(applicants.map((item) => item.studentId || item.student || item.id)).size
  }
}

async function beginCourseDeletion(button) {
  if (S.role !== 'admin') return
  const editor = $('#course-form')
  const course = courseById(button.dataset.courseDelete)
  if (!course || courseIsDeleted(course)) return toast('课程不存在或已删除')
  button.disabled = true
  try {
    const summary = isProductionConnected ? await courseDeletionSummary(course.id) : localCourseDeletionSummary(course)
    if (editor !== $('#course-form')) return
    showCourseDeletionDialog(summary)
  } catch (error) {
    toast(error.code === 'PGRST202' ? '请先完成课程删除功能的数据库更新' : error.message || '无法读取课程报名人数，请稍后重试')
  } finally {
    button.disabled = false
  }
}

function showCourseDeletionDialog(summary, typeName = false) {
  if (S.role !== 'admin') return
  $('#course-delete-modal')?.remove()
  const editor = $('#modal')
  if (!editor) return
  editor.inert = true
  document.body.insertAdjacentHTML('beforeend', `<div class="modal-layer" id="course-delete-modal"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="course-delete-heading">
    <div class="modal-head"><h2 id="course-delete-heading">${typeName ? '输入课程名称确认标记' : '确认标记为已删除'}</h2></div>
    <div class="modal-content">
      <p class="course-delete-name">${escapeHtml(summary.title)}</p>
      <div class="order-box"><div><span>已报名人数</span><b>${summary.enrolledCount} 人</b></div><div><span>累计申请人数（含已报名）</span><b>${summary.applicantCount} 人</b></div></div>
      <p class="course-delete-warning">标记后不能重新开放，相关家长端和教师端操作将关闭。历史记录会保留，管理员可勾选“显示已删除课程”查看。</p>
      ${typeName ? `<form id="course-delete-form" class="auth-form"><label>请手动输入上方完整课程名称<input class="field-input" id="course-delete-title" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="course-delete-hint"></label><p class="muted" id="course-delete-hint">必须与课程名称完全一致，包括空格和标点。</p><p id="course-delete-error" role="alert" hidden></p><div class="modal-actions"><button class="button secondary" type="button" data-course-delete-cancel>取消</button><button class="button secondary" type="button" data-course-delete-review hidden>重新查看人数</button><button class="button danger" type="submit" id="course-delete-submit" disabled>确认标记</button></div></form>` : '<div class="modal-actions"><button class="button secondary" type="button" data-course-delete-cancel>取消</button><button class="button danger" type="button" data-course-delete-next>继续标记</button></div>'}
    </div></div></div>`)
  const layer = $('#course-delete-modal')
  let busy = false
  let needsReview = false
  const close = () => {
    if (busy) return
    layer.remove()
    editor.inert = false
    editor.querySelector('[data-course-delete]')?.focus()
  }
  layer.querySelector('[data-course-delete-cancel]').onclick = close
  layer.querySelector('[data-course-delete-next]')?.addEventListener('click', () => showCourseDeletionDialog(summary, true))
  const input = $('#course-delete-title')
  const submit = $('#course-delete-submit')
  const setBusy = (value) => {
    busy = value
    layer.querySelectorAll('button').forEach((button) => { button.disabled = value })
    if (input) input.disabled = value
    if (submit) submit.disabled = value || needsReview || input.value !== summary.title
  }
  const showError = (error) => {
    needsReview = true
    $('#course-delete-error').textContent = errorLabel(error.message || '标记失败，请重新查看人数并确认')
    $('#course-delete-error').hidden = false
    layer.querySelector('[data-course-delete-review]').hidden = false
    setBusy(false)
  }
  input?.addEventListener('input', () => { submit.disabled = busy || needsReview || input.value !== summary.title })
  layer.querySelector('[data-course-delete-review]')?.addEventListener('click', async () => {
    setBusy(true)
    try {
      const course = courseById(summary.id)
      if (!course || courseIsDeleted(course)) throw new Error('课程不存在或已删除')
      const latest = isProductionConnected ? await courseDeletionSummary(summary.id) : localCourseDeletionSummary(course)
      showCourseDeletionDialog(latest)
    } catch (error) { showError(error) }
  })
  $('#course-delete-form')?.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (busy || needsReview || input.value !== summary.title || S.role !== 'admin') return
    setBusy(true)
    try {
      const course = courseById(summary.id)
      if (!course || courseIsDeleted(course)) throw new Error('课程不存在或已删除')
      if (isProductionConnected) await confirmCourseDeletion(summary, input.value)
      else {
        const latest = localCourseDeletionSummary(course)
        if (input.value !== latest.title) throw new Error('课程名称已变化，请重新确认')
        if (latest.enrolledCount !== summary.enrolledCount || latest.applicantCount !== summary.applicantCount) throw new Error('报名人数已变化，请重新查看人数并确认删除')
      }
      course.deletedAt = new Date().toISOString()
      course.status = 'deleted'
      if (S.thread === `course:${course.id}`) S.thread = ''
      layer.remove()
      editor.remove()
      render()
      toast('课程已标记为已删除')
      if (isProductionConnected) {
        try { await refreshRemoteData(); render() }
        catch { toast('课程已标记为已删除，请刷新页面获取最新数据') }
      }
    } catch (error) { showError(error) }
  })
  layer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close() }
    if (event.key !== 'Tab') return
    const elements = Array.from(layer.querySelectorAll('button, input')).filter((element) => !element.disabled && !element.hidden)
    const first = elements[0], last = elements.at(-1)
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  })
  const focusTarget = input || layer.querySelector('[data-course-delete-cancel]')
  focusTarget.focus()
}

async function handleCourseSubmit(event) {
  event.preventDefault()
  try {
    const coursePayload = {
      id: $('#course-id')?.value || '',
      title: $('#course-title')?.value.trim(),
      category: $('#course-category')?.value,
      eligibleGrades: $$('[name="eligible-grade"]:checked').map((input) => input.value),
      teacherId: $('#course-teacher')?.value || '',
      termId: $('#course-term')?.value || '',
      termBillingMonths: $('#term-billing-months')?.value || 4.5,
      weekday: $$('[name="course-weekday"]:checked').map((input) => input.value).join('、'),
      startsAt: $('#course-starts')?.value || '',
      endsAt: $('#course-ends')?.value || '',
      capacity: $('#course-capacity')?.value,
      allowTrial: $('#course-allow-trial')?.checked===true,
      status: $('#course-status')?.value,
      tuition: $('#course-tuition')?.value,
      monthlyTuition: $('#course-monthly-tuition')?.value,
      ...Object.fromEntries(courseFeeTypes.flatMap(({key})=>[[key+'Fee',$('#course-'+key+'-fee')?.value],[key+'FeeRequired',$('#course-'+key+'-fee-required')?.value==='true']])),
      location: $('#course-location')?.value.trim(),
      description: $('#course-description')?.value.trim()
    }
    if (courseIsDeleted(courseById(coursePayload.id))) throw new Error('已删除课程不可修改或恢复')
    if (!coursePayload.weekday) throw new Error('请勾选至少一个上课星期')
    coursePayload.capacity=parseCourseCapacity(coursePayload.capacity)
    validateCourseFees(coursePayload)
    const pricing = parseTuition(coursePayload.tuition, coursePayload.monthlyTuition)
    coursePayload.tuition = pricing.semester
    coursePayload.monthlyTuition = pricing.monthly
    if (!coursePayload.eligibleGrades.length) throw new Error('请勾选至少一个适用学生年级')
    if (isProductionConnected) {
      await saveCourse(coursePayload)
      await refreshRemoteData()
    } else {
      const existing = courseById(coursePayload.id)
      const term = availableTerms().find((item) => item.id === coursePayload.termId)
      const teacher = S.teachers.find((item) => item.id === coursePayload.teacherId)
      if (term) term.billingMonths = Number(coursePayload.termBillingMonths || 4.5)
      const localCourse = {
        id: existing?.id || `course-${Math.floor(Math.random() * 9000 + 1000)}`,
        title: coursePayload.title,
        eligibleGrades: coursePayload.eligibleGrades,
        en: coursePayload.category,
        cat: coursePayload.category,
        teacher: teacher?.full_name || existing?.teacher || 'TBD',
        teacherId: coursePayload.teacherId,
        weekday: coursePayload.weekday,
        startsAt: coursePayload.startsAt,
        endsAt: coursePayload.endsAt,
        time: [coursePayload.startsAt, coursePayload.endsAt].filter(Boolean).join('-') || existing?.time || '',
        termId: coursePayload.termId,
        term: term?.name || existing?.term || '当前学期',
        price: Number(coursePayload.tuition || 0),
        semesterTuition: pricing.semester,
        monthlyTuition: pricing.monthly,
        capacity: Number(coursePayload.capacity || 12),
        allowTrial: coursePayload.allowTrial,
        status: coursePayload.status,
        color: courseVisual({ cat: coursePayload.category }).color,
        icon: courseVisual({ cat: coursePayload.category }).icon,
        desc: coursePayload.description,
        ...Object.fromEntries(courseFeeTypes.flatMap(({key})=>[[key+'Fee',coursePayload[key+'Fee']],[key+'FeeRequired',coursePayload[key+'FeeRequired']]])),
        billingMonths: Number(coursePayload.termBillingMonths || 4.5)
      }
      if (existing) Object.assign(existing, localCourse)
      else courses.push(localCourse)
    }
    $('#modal')?.remove()
    S.page = coursePayload.category === 'Camp' ? 'camp' : 'courses'
    render()
    toast('课程已保存')
  } catch (error) {
    toast(error.message || '课程保存失败')
  }
}

async function handleTermSubmit(event) {
  event.preventDefault()
  try {
    const termPayload = {
      id: $('#term-id')?.value || '',
      name: $('#term-name')?.value.trim(),
      year: $('#term-year')?.value,
      season: $('#term-season')?.value,
      startsOn: $('#term-starts')?.value,
      endsOn: $('#term-ends')?.value,
      billingMonths: $('#term-billing')?.value,
      penalty: $('#term-penalty')?.value,
      status: $('#term-status')?.value,
      applicationOpen: $('#term-application-open')?.checked,
      paymentOpen: S.terms.find(term=>term.id===$('#term-id')?.value)?.payment_open ?? S.terms.find(term=>term.id===$('#term-id')?.value)?.paymentOpen ?? false
    }
    if (!termPayload.name || !termPayload.year || !termPayload.season || !termPayload.startsOn || !termPayload.endsOn) {
      throw new Error('请填写完整学期信息')
    }
    if (new Date(termPayload.startsOn) > new Date(termPayload.endsOn)) {
      throw new Error('学期开始日期不能晚于结束日期')
    }
    if (isProductionConnected) {
      await saveTerm(termPayload)
      await refreshRemoteData()
    } else {
      const existing = S.terms.find((term) => term.id === termPayload.id)
      if ((termPayload.status || 'active') === 'active') {
        S.terms.forEach((term) => {
          if (!existing || term.id !== existing.id) {
            term.status = 'closed'
          }
        })
      }
      const localTerm = {
        id: existing?.id || `term-${Math.floor(Math.random() * 9000 + 1000)}`,
        name: termPayload.name,
        year: Number(termPayload.year),
        season: termPayload.season,
        startsOn: termPayload.startsOn,
        endsOn: termPayload.endsOn,
        starts_on: termPayload.startsOn,
        ends_on: termPayload.endsOn,
        billingMonths: Number(termPayload.billingMonths || 4.5),
        billing_months: Number(termPayload.billingMonths || 4.5),
        penalty: Number(termPayload.penalty || 0),
        penalty_cents: Math.round(Number(termPayload.penalty || 0) * 100),
        status: termPayload.status || 'active',
        applicationOpen: Boolean(termPayload.applicationOpen),
        application_open: Boolean(termPayload.applicationOpen),
        paymentOpen: Boolean(termPayload.paymentOpen),
        payment_open: Boolean(termPayload.paymentOpen)
      }
      if (existing) Object.assign(existing, localTerm)
      else S.terms.unshift(localTerm)
    }
    $('#modal')?.remove()
    S.page = 'terms'
    render()
    toast('学期已保存')
  } catch (error) {
    toast(error.message || '学期保存失败')
  }
}

async function setActiveTerm(termId) {
  const term = availableTerms().find((item) => item.id === termId)
  if (!term) return
  const payload = {
    id: term.id,
    name: term.name || `${term.year} ${seasonLabel(term.season)}`,
    year: term.year,
    season: term.season,
    startsOn: term.starts_on || term.startsOn,
    endsOn: term.ends_on || term.endsOn,
    billingMonths: term.billing_months || term.billingMonths || 4.5,
    penalty: Number(term.penalty || term.penalty_cents / 100 || 0),
    status: 'active',
    applicationOpen: term.application_open ?? term.applicationOpen ?? true,
    paymentOpen: term.payment_open ?? term.paymentOpen ?? false
  }
  if (isProductionConnected) {
    try {
      await saveTerm(payload)
      await refreshRemoteData()
      render()
      toast('当前学期已更新')
    } catch (error) {
      toast(error.message || '当前学期更新失败')
    }
    return
  }
  S.terms.forEach((item) => {
    item.status = item.id === termId ? 'active' : 'closed'
  })
  saveDemoState()
  render()
  toast('当前学期已更新')
}

async function toggleCourseRegistration(courseId) {
  const course = courseById(courseId)
  if (!course || courseIsDeleted(course)) return
  const nextStatus = courseStatus(course) === 'open' ? 'closed' : 'open'
  try {
    if (isProductionConnected) {
      await saveCourse({ ...course, category: course.cat, tuition: courseSemesterTuition(course), monthlyTuition: coursePricing(course).monthly, status: nextStatus })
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

async function inviteTeacher(teacherId, button) {
  if (S.role !== 'admin') return
  const teacher = S.teachers.find((item) => item.id === teacherId)
  if (!teacher?.active || !teacher.email?.trim() || !teacher.phone?.trim()) return toast('请先启用老师并补齐邮箱和电话')
  button.disabled = true
  try {
    if (isProductionConnected) {
      const supabase = await getSupabase()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('请先登录管理员账号')
      const response = await fetch('/api/teacher-invitations', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ teacherId })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '邀请发送失败')
      await refreshRemoteData()
    } else {
      teacher.invitation_id = crypto.randomUUID()
      teacher.invitation_requested_at = new Date().toISOString()
      teacher.invitation_sent_at = teacher.invitation_requested_at
    }
    render()
    toast(isProductionConnected ? '邀请已发送，请老师检查邮箱和垃圾邮件' : '演示：已记录邀请，未发送实际邮件')
    setTimeout(() => { if (S.role === 'admin' && S.page === 'teachers' && !$('#modal')) render() }, 60000)
  } catch (error) { toast(error.message || '邀请发送失败'); button.disabled = false }
}

async function handleParentAvatarChange(event) {
  if (S.parentProfileSaving) return
  const file = event.target.files?.[0]
  if (!file) return
  const sequence = ++S.parentAvatarSequence
  S.parentAvatarBusy = true
  const submit = $('#parent-profile-submit')
  if (submit) submit.disabled = true
  try {
    const avatar = await prepareParentAvatar(file)
    if (sequence !== S.parentAvatarSequence) { URL.revokeObjectURL(avatar.previewUrl); return }
    if (S.parentAvatarDraft?.previewUrl?.startsWith('blob:')) URL.revokeObjectURL(S.parentAvatarDraft.previewUrl)
    S.parentAvatarDraft = avatar
    updateParentAvatarPreview()
  } catch (error) { if (sequence === S.parentAvatarSequence) toast(error.message || '头像读取失败') }
  finally { if (sequence === S.parentAvatarSequence) { S.parentAvatarBusy = false; if (submit) submit.disabled = false } }
}

async function handleParentProfileSubmit(event) {
  event.preventDefault()
  if (S.role !== 'parent' || !S.user || S.parentAvatarBusy || S.parentProfileSaving) return
  const submit = event.currentTarget.querySelector('[type="submit"]')
  try {
    const values = parentProfileValues($('#parent-profile-name').value, $('#parent-profile-phone').value)
    const wasIncomplete = parentProfileNeedsCompletion(ownParentProfile())
    S.parentProfileSaving = true
    submit.disabled = true
    let profile
    if (isProductionConnected) {
      const result = await saveMyParentProfile({ ...values, avatar: S.parentAvatarDraft?.blob, removeAvatar: S.parentAvatarDraft?.remove })
      profile = result.profile
      S.parentAvatarUrl = result.avatarUrl
    } else {
      profile = { ...(ownParentProfile() || { id: S.user.id, role: 'parent' }), full_name: values.fullName,
        phone: values.phone, email: S.user.email, parent_profile_completed_at: new Date().toISOString() }
      if (S.parentAvatarDraft?.remove) profile.avatar_data_url = ''
      else if (S.parentAvatarDraft?.dataUrl) profile.avatar_data_url = S.parentAvatarDraft.dataUrl
    }
    const existing = ownParentProfile()
    if (existing) Object.assign(existing, profile)
    else S.profiles.push(profile)
    resetParentAvatarDraft()
    S.page = wasIncomplete ? 'home' : 'parent-profile'
    render()
    if(parentProfileVisitPending(ownParentProfile())) {
      toast('资料已保存，请点击金色“点击此处继续使用”按钮')
      $('#profile-continue-section')?.scrollIntoView({behavior:'smooth',block:'center'})
    } else toast('家长资料已保存')
  } catch (error) { toast(error.message || '资料保存失败'); submit.disabled = false }
  finally { S.parentProfileSaving = false }
}

async function handleParentInvitationSubmit(event) {
  event.preventDefault()
  if (S.role !== 'parent' || !S.user) return
  const submit = event.currentTarget.querySelector('[type="submit"]')
  try {
    if (parentProfileNeedsCompletion(ownParentProfile())) throw new Error('请先保存完整的本人资料')
    const email = $('#parent-invitation-email').value.trim().toLowerCase()
    if (!email || email === S.user.email?.toLowerCase()) throw new Error('请输入对方的邮箱，不能邀请自己')
    const studentIds = $$('[name="invite-student"]:checked').map(input => input.value)
    const permission = $('#parent-invitation-permission')?.value || 'view'
    submit.disabled = true
    if (isProductionConnected) {
      const supabase = await getSupabase()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('请先重新登录')
      const response = await fetch('/api/parent-invitations', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ email, studentIds, permission })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '邀请发送失败')
      await refreshRemoteData()
    } else {
      S.parentInvitations.push({ id: crypto.randomUUID(), permission, sender_email: S.user.email.toLowerCase(), recipient_email: email, students: S.students.filter(child => studentIds.includes(child.id)).map(child => ({id:child.id,name:child.name})) })
      if (!S.parentSharingAccounts.some(account => account.email === email)) S.parentSharingAccounts.push({email,accepted:false,student_ids:studentIds,permission})
    }
    render()
    toast(isProductionConnected ? '邀请已发送，请对方检查邮箱和垃圾邮件' : '演示：已记录邀请，未发送实际邮件')
  } catch (error) { toast(error.message || '邀请发送失败'); submit.disabled = false }
}

async function handleEmergencyContactsSubmit(event) {
  event.preventDefault()
  if (S.parentProfileSaving) return
  const button = event.currentTarget.querySelector('[type="submit"]')
  const basicSave = $('#parent-profile-submit')
  try {
    const values = validateEmergencyContacts(rawEmergencyContacts($('#parent-emergency')).filter(contact=>['name','phone','relationship'].some(key=>contact[key].trim())),{allowEmpty:true})
    S.parentProfileSaving = true; button.disabled = true; if (basicSave) basicSave.disabled = true
    const contacts = isProductionConnected ? await saveMyEmergencyContacts(values) : values
    ownParentProfile().emergency_contacts = contacts
    S.parentProfileSaving = false; S.page = 'parent-profile'; render()
    toast('紧急联系人已保存，已建立的孩子档案不会改变')
  } catch (error) { toast(error.message || '紧急联系人保存失败'); button.disabled = false; if (basicSave) basicSave.disabled = false }
  finally {S.parentProfileSaving=false}
}

async function handleHomeworkSubmit(event) {
  event.preventDefault()
  if (S.homeworkPublishing) return
  const button = $('#homework-submit')
  try {
    const courseId = $('#homework-course').value
    const course = teacherCourses().find(item => item.id === courseId)
    if (!course || courseIsDeleted(course)) throw new Error('请先选择自己负责的有效课程')
    const values = validateHomeworkDetails($('#homework-title').value,$('#homework-due').value)
    const selected = validateHomeworkFiles($('#homework-files').files)
    S.homeworkPublishing = true
    button.disabled = true; button.textContent = '正在上传...'
    if (isProductionConnected) {
      await publishTeacherHomework({courseId,...values,files:selected.map(item => item.file)})
      await refreshRemoteData()
    } else {
      const files = await Promise.all(selected.map(async ({file,mimeType}) => ({
        id:crypto.randomUUID(),name:file.name,mimeType,size:file.size,
        dataUrl:await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('文件读取失败')); reader.readAsDataURL(file) })
      })))
      const weekKey = homeworkWeekISO()
      const homework = {id:crypto.randomUUID(),courseId,...values,weekKey,files,publishedAt:new Date().toISOString(),summary:''}
      const index = S.homework.findIndex(item => item.courseId === courseId && item.weekKey === weekKey)
      if (index >= 0) S.homework[index] = homework
      else S.homework.unshift(homework)
    }
    S.homeworkPublishing = false
    render(); toast('作业文件已发布，家长登录后可下载')
  } catch (error) {
    toast(error.message || '发布失败，请稍后重试')
    if (button) { button.disabled = false; button.textContent = '发布作业' }
  } finally { S.homeworkPublishing = false }
}

async function handleHomeworkDownload(id, button) {
  let objectUrl = ''
  try {
    button.disabled = true
    const file = S.homework.flatMap(item => item.files || []).find(item => item.id === id)
    let url, name
    if (isProductionConnected) {
      const result = await downloadTeacherHomework(id)
      objectUrl = URL.createObjectURL(result.blob); url = objectUrl; name = result.name
    } else {
      if (!file?.dataUrl) throw new Error('文件暂时无法下载')
      url = file.dataUrl; name = file.name
    }
    const link = document.createElement('a'); link.href = url; link.download = name; link.hidden = true
    document.body.append(link); link.click(); link.remove()
    if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl),10000)
  } catch (error) { if (objectUrl) URL.revokeObjectURL(objectUrl); toast(error.message || '下载失败') }
  finally { button.disabled = false }
}

function removeSharedParentModal(email) {
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><h2>移除共享家长</h2><button class="icon-button" data-close>×</button></div><div class="modal-content"><p>确定移除 <strong>${escapeHtml(email)}</strong> 吗？</p><p>该家长将无法查看、缴费或修改您分享的所有孩子资料、报名和账单，尚未接受的旧邀请也会失效。</p><p><strong>孩子资料、历史报名和账单都会保留，不会删除。</strong></p><p class="muted">移除后立即生效，无需对方确认。以后如需再次共享，请重新发送邀请，并由对方接受。</p></div><div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button danger" type="button" id="parent-remove-confirm" data-email="${escapeHtml(email)}">确认移除</button></div></div></div>`
}

async function handleRemoveSharedParent(event) {
  const button = event.currentTarget
  const email = button.dataset.email
  try {
    button.disabled = true
    if (isProductionConnected) {
      const { error } = await (await getSupabase()).rpc('remove_shared_parent', { p_email: email })
      if (error) throw error
      await refreshRemoteData()
    } else {
      S.parentSharingAccounts = S.parentSharingAccounts.filter(account => account.email !== email)
      S.parentInvitations = S.parentInvitations.filter(invitation => invitation.recipient_email !== email)
    }
    $('#modal')?.remove()
    render(); toast('共享访问已立即取消，无需对方确认；学生资料、历史报名和账单均已保留')
  } catch (error) { toast(error.message || '移除失败，请稍后重试'); button.disabled = false }
}

async function handleParentPermissionSubmit(event) {
  event.preventDefault()
  const form = event.currentTarget
  const submit = form.querySelector('[type="submit"]')
  try {
    submit.disabled = true
    const email = form.dataset.email
    const permission = form.elements.permission.value
    if (isProductionConnected) {
      const { error } = await (await getSupabase()).rpc('set_parent_sharing_permission', { p_email: email, p_permission: permission })
      if (error) throw error
      await refreshRemoteData()
    } else S.parentSharingAccounts.find(account => account.email === email).permission = permission
    render(); toast('共享权限已立即更新，无需对方确认')
  } catch (error) { toast(error.message || '权限更新失败'); submit.disabled = false }
}

async function acceptParentInvitation(id, button) {
  try {
    button.disabled = true
    if (isProductionConnected) {
      const { error } = await (await getSupabase()).rpc('accept_parent_invitation', { p_id: id })
      if (error) throw error
      await refreshRemoteData()
    } else throw new Error('请在线上账号中通过邀请邮件接受邀请')
    render(); toast('已接受邀请，已按对方设置的权限开放孩子资料')
  } catch (error) { toast(error.message || '接受邀请失败'); button.disabled = false }
}

async function handleMyTeacherProfileSubmit(event) {
  event.preventDefault()
  if (S.role !== 'teacher') return
  const teacher = currentTeacher()
  if (!teacher?.active) return toast('未找到已启用的本人老师资料，请联系管理员')
  const submit = event.currentTarget.querySelector('[type="submit"]')
  try {
    const payload = {
      phone: $('#my-teacher-phone').value.trim(), wechat: $('#my-teacher-wechat').value.trim(),
      preferredName: $('#my-teacher-preferred-name').value.trim()
    }
    if (!payload.phone) throw new Error('请填写老师电话')
    submit.disabled = true
    if (isProductionConnected) {
      const saved = await saveMyTeacherProfile(payload)
      Object.assign(teacher, saved)
      await refreshRemoteData()
    } else Object.assign(teacher, { phone: payload.phone, wechat: payload.wechat, preferred_name: payload.preferredName })
    render()
    toast('我的资料已保存')
  } catch (error) { toast(error.message || '资料保存失败'); submit.disabled = false }
}

async function handleTeacherSubmit(event) {
  event.preventDefault()
  if (S.role !== 'admin') return
  const submit = event.currentTarget.querySelector('[type="submit"]')
  try {
    const teacherPayload = {
      id: $('#teacher-id')?.value || undefined,
      fullName: $('#teacher-name')?.value.trim(),
      preferredName: $('#teacher-preferred-name')?.value.trim(),
      email: $('#teacher-email')?.value.trim(),
      phone: $('#teacher-phone')?.value.trim(),
      wechat: $('#teacher-wechat')?.value.trim(),
      active: $('#teacher-active')?.checked
    }
    if (!teacherPayload.fullName) throw new Error('请填写老师姓名')
    if (!teacherPayload.email) throw new Error('请填写老师邮箱')
    if (!teacherPayload.phone) throw new Error('请填写老师电话')
    if (teacherPayload.id && !S.teachers.some((teacher) => teacher.id === teacherPayload.id)) throw new Error('找不到这位老师，请刷新后重试')
    submit.disabled = true
    if (isProductionConnected) {
      await saveTeacher(teacherPayload)
      await refreshRemoteData()
    } else if (teacherPayload.id) {
      const teacher = S.teachers.find((item) => item.id === teacherPayload.id)
      if (teacher.email?.trim().toLowerCase() !== teacherPayload.email.toLowerCase() || !teacherPayload.active) {
        Object.assign(teacher, { profile_id: null, invitation_id: null, invitation_requested_at: null, invitation_sent_at: null, invitation_accepted_at: null })
      }
      Object.assign(teacher, {
        full_name: teacherPayload.fullName, preferred_name: teacherPayload.preferredName || '', email: teacherPayload.email || '', phone: teacherPayload.phone,
        wechat: teacherPayload.wechat || '', active: teacherPayload.active
      })
      courses.filter((course) => course.teacherId === teacherPayload.id).forEach((course) => { course.teacher = teacherPayload.fullName })
      S.enrollments.filter((enrollment) => courseById(enrollment.courseId)?.teacherId === teacherPayload.id).forEach((enrollment) => { enrollment.teacherName = teacherPayload.fullName })
    } else {
      S.teachers.unshift({
        id: `teacher-${Math.floor(Math.random() * 9000 + 1000)}`,
        full_name: teacherPayload.fullName,
        preferred_name: teacherPayload.preferredName || '',
        email: teacherPayload.email || '',
        phone: teacherPayload.phone,
        wechat: teacherPayload.wechat || '',
        active: teacherPayload.active,
        profile_id: ''
      })
    }
    $('#modal')?.remove()
    S.page = 'teachers'
    render()
    toast('老师已保存')
  } catch (error) {
    toast(error.message || '老师保存失败')
    submit.disabled = false
  }
}

function confirmTransportReplacement(existing,student,payload) {
  return new Promise(resolve=>{
    const previousFocus=document.activeElement
    document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="transport-replace-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="transport-replace-heading" aria-describedby="transport-replace-description"><div class="modal-head"><h2 id="transport-replace-heading">是否覆盖原校车申请？</h2></div><div class="modal-content"><p id="transport-replace-description">${escapeHtml(student.name)} 在${escapeHtml(termDisplayName())}已有一份校车申请。每个孩子每学期只能保留一份当前申请。</p><p>原申请：<strong>${escapeHtml(existing.schoolName)}</strong> · ${escapeHtml(transportStatusLabel(existing.status))}</p><p>本次申请：<strong>${escapeHtml(payload.schoolName)}</strong> · 安全座椅：${escapeHtml(seatLabel(payload.seatRequirement))}</p><p>覆盖后将重新等待学校审批，原申请记录保留。已有账单和付款不会自动更改。</p></div><div class="modal-actions"><button class="button secondary" type="button" id="transport-keep-existing">保留原申请</button><button class="button primary" type="button" id="transport-replace-confirm">覆盖并重新提交</button></div></div></div>`)
    const layer=$('#transport-replace-layer')
    const close=accepted=>{layer.remove();if(previousFocus?.isConnected)previousFocus.focus();resolve(accepted)}
    $('#transport-keep-existing').onclick=()=>close(false)
    $('#transport-replace-confirm').onclick=()=>close(true)
    layer.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(false)}
      if(event.key==='Tab'){event.preventDefault();const buttons=Array.from(layer.querySelectorAll('button'));buttons[(buttons.indexOf(document.activeElement)+1)%buttons.length].focus()}
    })
    $('#transport-keep-existing').focus()
  })
}

function showTransportSubmitSuccess(student,payload,replaced) {
  const previousFocus=document.activeElement
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="transport-success-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="transport-success-heading" aria-describedby="transport-success-description"><div class="modal-head"><h2 id="transport-success-heading">${replaced ? '校车申请已覆盖' : '校车申请提交成功'}</h2></div><div class="modal-content"><p>${escapeHtml(student.name)} · ${escapeHtml(payload.schoolName)}</p><p id="transport-success-description">${replaced ? '原申请已覆盖，等待学校重新审批。' : '申请已提交，等待学校审批。'}可前往“申请”页面查看状态。</p></div><div class="modal-actions"><button class="button primary" type="button" id="transport-success-close">知道了</button></div></div></div>`)
  const layer=$('#transport-success-layer'),button=$('#transport-success-close')
  const close=()=>{layer.remove();if(previousFocus?.isConnected)previousFocus.focus()}
  button.onclick=close
  layer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}
    if(event.key==='Tab'){event.preventDefault();button.focus()}
  })
  button.focus()
}

function showTransportApprovedConflict(message) {
  $('#transport-failure-layer')?.remove()
  const previous=document.activeElement
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="transport-failure-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="transport-failure-title" aria-describedby="transport-failure-description"><div class="modal-head"><h2 id="transport-failure-title">校车申请失败</h2></div><div class="modal-content"><p id="transport-failure-description">${escapeHtml(message)}</p></div><div class="modal-actions"><button class="button primary" id="transport-failure-close">知道了</button></div></div></div>`)
  const button=$('#transport-failure-close'),close=()=>{$('#transport-failure-layer')?.remove();if(previous?.isConnected)previous.focus()}
  button.onclick=close;$('#transport-failure-layer').onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();close()}else if(event.key==='Tab'){event.preventDefault();button.focus()}}
  button.focus()
}

async function handleTransportSubmit(event) {
  event.preventDefault()
  if (S.transportSubmitting || $('#transport-success-layer') || $('#transport-replace-layer') || $('#transport-failure-layer')) return
  if (!requireParentProfileForAction()) return
  const form=event.currentTarget
  const submit=form.querySelector('button[type="submit"]')
  const studentId = $('#transport-student')?.value
  const student = S.students.find((item) => item.id === studentId)
  S.transportSubmitting=true
  if(submit){submit.disabled=true;submit.textContent='提交中…'}
  const feedback=message=>{S.transportFeedback=message;const field=$('#transport-submit-feedback');if(field)field.textContent=message}
  feedback('正在提交，请稍候…')
  try {
    if (!student) throw new Error('请先选择孩子')
    if (!canEditChild(student.id)) throw new Error('当前权限不允许提交校车申请')
    const approved=S.transportRequests.find(request=>request.studentId===studentId && transportRequestInTerm(request,activeTerm()?.id) && ['approved','active'].includes(request.status))
    if(approved)throw new Error(`申请失败：该学生本学期已有通过的 ${approved.schoolName} 校车申请。如需修改，请联系学校。`)
    if (studentNeedsTermReview(student)) {feedback('请先核对本学期资料。');return openStudentTermReview(student)}
    const destination = resolveTransportDestination(S.transportDestinations,activeTerm()?.id,student.school,$('#transport-destination')?.value)
    if (!destination) throw new Error('当前学期未设置该学校的校车价格，请选择已配置的目的地或联系学校')
    const payload = {
      studentId,
      schoolName: destination?.school_name || student.school,
      destinationId: destination?.id || null,
      semesterFeeCents:destination.semester_fee_cents,
      monthlyFeeCents:destination.monthly_fee_cents,
      serviceType: '放学校车',
      seatRequirement: $('[name="seat-requirement"]:checked')?.value,
      scheduleNote: $('#transport-note')?.value.trim()
    }
    if (!payload.seatRequirement) throw new Error('请选择安全座椅类型')
    let replaced=false
    if (isProductionConnected) {
      let result=await saveTransportRequest(payload)
      while(result.requires_confirmation) {
        if(!await confirmTransportReplacement(result.existing,student,payload)){feedback('已保留原校车申请。');return}
        result=await saveTransportRequest({...payload,replaceId:result.existing.id,replaceUpdatedAt:result.existing.updatedAt})
      }
      replaced=result.replaced
      feedback(replaced ? '校车申请已覆盖，等待学校重新审批。' : '校车申请已提交，等待学校审批。')
      try {await refreshRemoteData()} catch {toast('申请已保存，列表暂时无法刷新，请稍后刷新查看')}
    } else {
      const existing=currentTransportRequest(studentId)
      if(existing) {
        if(existing.status!=='withdrawn' && !await confirmTransportReplacement(existing,student,payload)){feedback('已保留原校车申请。');return}
        existing.supersededAt=new Date().toISOString()
        recordDemoRequestEvent('transport',existing,'replaced')
        replaced=existing.status!=='withdrawn'
      }
      S.transportRequests.unshift({
        id: `tr-${Math.floor(Math.random() * 9000 + 1000)}`,
        parentId: S.user?.id,
        parent: activeParentName(),
        studentId,
        termId: activeTerm()?.id,
        replacesRequestId: existing?.id || null,
        student: student.name,
        schoolName: payload.schoolName,
        destinationId: payload.destinationId,
        semesterFee: destination ? destination.semester_fee_cents / 100 : null,
        monthlyFee: destination?.monthly_fee_cents == null ? null : destination.monthly_fee_cents / 100,
        serviceType: payload.serviceType,
        seatRequirement: payload.seatRequirement,
        scheduleNote: payload.scheduleNote,
        status: 'pending',
        adminNotes: '',
        createdAt: '刚刚'
      })
      recordDemoRequestEvent('transport',S.transportRequests[0],'submitted')
      feedback(replaced ? '校车申请已覆盖，等待学校重新审批。' : '校车申请已提交，等待学校审批。')
    }
    S.transportStudentId=studentId
    S.transportSubmitting=false
    render()
    showTransportSubmitSuccess(student,payload,replaced)
  } catch (error) {
    feedback(error.message || '校车申请提交失败，请重试。')
    if(error.message?.includes('价格已更新')) {
      const draft={destination:$('#transport-destination')?.value,note:$('#transport-note')?.value,seat:$('[name="seat-requirement"]:checked')?.value}
      try {
        await refreshRemoteData();render()
        if($('#transport-destination')) $('#transport-destination').value=draft.destination || ''
        if($('#transport-note')) $('#transport-note').value=draft.note || ''
        $$('[name="seat-requirement"]').forEach(input=>{input.checked=input.value===draft.seat})
        updateTransportPrice()
      } catch {}
    }
    if(error.message?.includes('如需修改，请联系学校'))showTransportApprovedConflict(error.message)
    else toast(error.message || '校车申请提交失败')
  } finally {
    S.transportSubmitting=false
    const currentSubmit=$('#transport-form button[type="submit"]')
    if(currentSubmit){currentSubmit.disabled=!$('#transport-student')?.value;currentSubmit.textContent='提交申请'}
  }
}

async function handlePaymentConfirmSubmit(event) {
  event?.preventDefault()
  if(S.paymentConfirmSaving) return
  const invoiceId = $('#payment-invoice-id')?.value
  const returnRole = $('#payment-return-role')?.value || S.role
  const returnPage = $('#payment-return-page')?.value || S.page
  const invoice = availableInvoices().find((item) => item.id === invoiceId)
  try {
    if (!invoice || S.role!=='admin') throw new Error('只有管理员可以确认收款')
    const balance = Math.max(0, (invoice.total || 0) - (invoice.paid || 0))
    const amount = invoiceAmountCents($('#payment-amount')?.value)/100
    if (amount <= 0) throw new Error('请输入有效收款金额')
    if (amount > balance) throw new Error(`本次金额不能超过剩余金额 ${usd(balance)}`)
    const reference = $('#payment-reference')?.value.trim()
    const note = $('#payment-note')?.value.trim() || '管理员手动记录收款'
    S.paymentConfirmSaving=true
    const submit=$('[data-payment-confirm-submit]');if(submit)submit.disabled=true
    if (isProductionConnected) {
      const updatedInvoice = await confirmManualPaymentForApplication({
        applicationId: invoice.applicationId,
        invoiceId: invoice.id,
        provider: config.paymentMode === 'stripe' ? 'manual' : 'zelle',
        amountCents: Math.round(amount * 100),
        requestId: $('#payment-request-id')?.value,
        reference,
        note
      })
      await refreshRemoteData()
      const refreshedInvoice = availableInvoices().find((item) => item.id === invoice.id)
      if (updatedInvoice && refreshedInvoice) {
        refreshedInvoice.paid = (updatedInvoice.paid_cents || 0) / 100
        refreshedInvoice.status = updatedInvoice.status
      }
      invoice.paid = refreshedInvoice?.paid ?? (updatedInvoice?.paid_cents || 0) / 100
      invoice.status = refreshedInvoice?.status || updatedInvoice?.status || invoice.status
      applyLocalRouteOverride({ includePage: true })
    } else {
      invoice.paid = Math.min(invoice.total, (invoice.paid || 0) + amount)
      invoice.status = invoice.paid >= invoice.total ? 'paid' : 'partial'
      S.payments.unshift({
        id: `pay-${Math.floor(Math.random() * 9000 + 1000)}`,
        invoiceId: invoice.id,
        applicationId: invoice.applicationId || invoice.applicationIds?.[0] || '',
        student: invoice.student,
        provider: config.paymentMode === 'stripe' ? 'manual' : 'zelle',
        amount,
        reference: reference || `manual-${invoice.id}-${Date.now()}`,
        note,
        receivedAt: new Date().toISOString()
      })
      const apps = invoice.applicationIds?.length ? S.applications.filter((item) => invoice.applicationIds.includes(item.id)) : S.applications.filter((item) => item.id === invoice.applicationId)
      apps.forEach((app) => {
        app.notes = invoice.status === 'paid' ? '财务已确认收款，等待学校最终确认入班。' : `已部分收款 ${usd(invoice.paid)}，剩余 ${usd(Math.max(0, invoice.total - invoice.paid))}。`
      })
    }
    $('#modal')?.remove()
    S.role = returnRole
    S.page = returnPage
    render()
    toast(invoice.status === 'paid' ? '收款已确认，invoice 已付清' : '已记录部分收款')
  } catch (error) {
    if($('#payment-confirm-error'))$('#payment-confirm-error').textContent=error.message || '收款确认失败';else toast(error.message || '收款确认失败')
  } finally {
    S.paymentConfirmSaving=false
    const submit=$('[data-payment-confirm-submit]');if(submit)submit.disabled=false
  }
}

async function handleInvoiceEditSubmit(event) {
  event.preventDefault()
  const ctx=S.invoiceEditor,invoice=availableInvoices().find(item=>item.id===ctx?.invoiceId)
  if(!ctx || ctx.saving) return
  const submit=$('#invoice-edit-form button[type=submit]')
  try {
    if(!invoice || S.role!=='admin') throw new Error('只有管理员可以编辑账单')
    readInvoiceEditorForm(ctx)
    const result=validateInvoiceRows(ctx.rows,Math.round((invoice.paid || 0)*100),Math.round((invoice.credit || 0)*100))
    if(!ctx.label || ctx.label.length>300) throw new Error('请填写不超过 300 字符的账单说明')
    ctx.saving=true;if(submit)submit.disabled=true
    if(isProductionConnected) {
      await reviseInvoice({invoiceId:invoice.id,revision:ctx.revision,rows:result.rows,label:ctx.label,dueOn:ctx.due,notes:ctx.notes,showEin:ctx.showEin,requestId:ctx.requestId})
      try {await refreshRemoteData()} catch {$('#modal')?.remove();toast('账单明细已保存，请刷新页面查看最新版本');return}
    } else {
      const before={revision:invoice.revision || 1,total:invoice.total,paid:invoice.paid,items:JSON.parse(JSON.stringify(invoice.items || [])),due:invoice.due,notes:invoice.billingNotes}
      const items=result.rows.map(row=>{
        const old=invoice.items?.find(item=>item.id===row.id)
        const source={original_description:old?.description || row.description,original_amount_cents:Math.round((old?.amount || 0)*100),...(old?.source || {source_kind:'custom',source_id:row.id,component:'custom'}),
          retained_amount_cents:row.amount_cents,excluded:row.excluded,description:row.description,billing_period:row.billing_period,amount_cents:row.excluded?0:row.amount_cents}
        return {...old,id:row.id,description:row.description,billingPeriod:row.billing_period,amount:source.amount_cents/100,source}
      })
      const school={...(invoice.snapshot?.school || {})};delete school.ein;if(ctx.showEin)school.ein=invoiceSchoolEin
      Object.assign(invoice,{items,item:ctx.label,total:result.total/100,due:ctx.due,billingNotes:ctx.notes,revision:ctx.revision+1,
        status:result.total===Math.round((invoice.paid || 0)*100)?'paid':invoice.paid>0?'partial':'unpaid',snapshot:{...invoice.snapshot,lines:items.map(item=>item.source),show_ein:ctx.showEin,school}})
      invoice.editHistory ||= [];invoice.editHistory.push({revision:invoice.revision,at:new Date().toISOString(),before})
    }
    $('#modal')?.remove();render()
    const updated=availableInvoices().find(item=>item.id===ctx.invoiceId)
    if(updated){document.body.insertAdjacentHTML('beforeend',invoiceVersionsModal(updated));modalBind()}
    toast(ctx.showEin?'EIN 参考版已公开，原账单付款设置保留':'新版本已公开并用于付款，旧版已取消公开')
  } catch(error){if($('#invoice-edit-error'))$('#invoice-edit-error').textContent=error.message;else toast(error.message || '账单更新失败')}
  finally {ctx.saving=false;if(submit?.isConnected)submit.disabled=false}
}


async function createCombinedInvoice(groupKey) {
  const group = combinedBillingGroups().find((item) => item.key === groupKey)
  if (!group) return toast('没有可合并的账单项目')
  await openCombinedInvoicePreview(group)
}

function localCombinedInvoiceDraft(group,plan=group.plan || 'preferred',month=group.month || null) {
  const student=S.students.find(item=>item.id===group.studentId) || {id:group.studentId,name:group.student,parentId:group.parentId}
  const parent=S.profiles.find(item=>item.id===student.parentId) || {id:group.parentId,full_name:group.parent}
  const term=S.terms.find(item=>item.id===group.termId) || {id:group.termId,name:'学期待确认'}
  if(plan==='pending'){const draft=demoCombinedInvoiceDraft({...group,apps:group.initialApps || [],transports:group.initialTransports || []},{student,parent,term,courses,invoices:S.invoices,plan:'preferred',month});return {...draft,plan,lines:[...draft.lines,...(group.renewalLines || [])]}}
  return demoCombinedInvoiceDraft(group,{student,parent,term,courses,invoices:S.invoices,plan,month})
}

function combinedPreviewRequest(ctx) {
  return {studentId:ctx.group.studentId,termId:ctx.group.termId,applicationIds:ctx.group.apps.map(app=>app.id),transportIds:ctx.group.transports.map(request=>request.id),plan:ctx.plan,month:ctx.month}
}

async function openCombinedInvoicePreview(group,plan=group.plan || 'preferred') {
  if(S.role!=='admin' || $('#combined-invoice-layer')) return
  const term=S.terms.find(item=>item.id===group.termId)
  const ctx={group,plan,month:group.month || (term?.starts_on || term?.startsOn || '').slice(0,7) || currentMonthKey(),
    dueOn:new Date(Date.now()+7*86400000).toLocaleDateString('en-CA',{timeZone:'America/Chicago'}),notes:'',showEin:false,adjustments:{},excludedKeys:[],extraLines:[],generationKey:crypto.randomUUID(),loading:true,error:''}
  S.combinedInvoicePreview=ctx
  document.body.insertAdjacentHTML('beforeend','<div class="modal-layer" id="combined-invoice-layer"></div>')
  await loadCombinedInvoicePreview(ctx)
}

async function loadCombinedInvoicePreview(ctx) {
  ctx.loading=true;ctx.error='';ctx.previewError=false
  renderCombinedInvoicePreview(ctx)
  try {
    const draft=isProductionConnected ? await previewCombinedInvoice(combinedPreviewRequest(ctx)) : localCombinedInvoiceDraft(ctx.group,ctx.plan,ctx.month)
    if(S.combinedInvoicePreview!==ctx) return
    const previous=ctx.draft
    ctx.excludedKeys=[...new Set(ctx.excludedKeys.map(key=>{
      const old=previous?.lines.find(line=>line.key===key)
      return draft.lines.find(line=>line.key===key || old && line.source_kind===old.source_kind && line.source_id===old.source_id && line.component===old.component)?.key
    }).filter(Boolean))]
    ctx.draft=draft;ctx.month=draft.month
    ctx.adjustments=Object.fromEntries(Object.entries(ctx.adjustments).filter(([key])=>draft.lines.some(line=>line.key===key)))
  } catch(error){ctx.error=error.message || '无法读取账单预览，请重试';ctx.previewError=true}
  finally {ctx.loading=false;if(S.combinedInvoicePreview===ctx) renderCombinedInvoicePreview(ctx)}
}

function readCombinedInvoiceForm(ctx,skipKey='') {
  const adjustments={...ctx.adjustments},extraLines=[]
  $$('[data-combined-amount]').forEach(input=>{
    const key=input.dataset.combinedAmount
    if(key===skipKey) return
    const line=ctx.draft.lines.find(item=>item.key===key)
    const value=invoiceAmountCents(input.value)
    const description=validateInvoiceEnglish($$('[data-combined-description]').find(input=>input.dataset.combinedDescription===key)?.value || '')
    if(!line) {
      const extra=ctx.extraLines.find(item=>`custom:${item.id}`===key)
      if(!extra) throw new Error('新增收费项目已变更，请重新预览')
      const period=validateInvoiceEnglish($$('[data-combined-period]').find(input=>input.dataset.combinedPeriod===key)?.value || '',{maxLength:80})
      extraLines.push({id:extra.id,description,billing_period:period,amount_cents:value});return
    }
    delete adjustments[line.key]
    const change={}
    if(value!==line.amount_cents) change.amount_cents=value
    if(description!==line.description) change.description=description
    if(Object.keys(change).length) adjustments[line.key]=change
  })
  combinedInvoiceTotal(ctx.draft,adjustments,ctx.excludedKeys,extraLines)
  ctx.adjustments=adjustments;ctx.extraLines=extraLines;ctx.notes=validateInvoiceEnglish($('#combined-invoice-notes')?.value || '',{allowEmpty:true,maxLength:2000});ctx.dueOn=$('#combined-invoice-due')?.value || ctx.dueOn
  ctx.showEin=Boolean($('#combined-invoice-show-ein')?.checked)
  return adjustments
}

function renderCombinedInvoicePreview(ctx) {
  const layer=$('#combined-invoice-layer')
  if(!layer || S.combinedInvoicePreview!==ctx) return
  const draft=ctx.draft
  const lines=draft ? combinedInvoiceLines(draft,ctx.adjustments,ctx.excludedKeys,ctx.extraLines) : []
  const rows=lines.filter(line=>!line.excluded).map(line=>[`<textarea class="field-input" aria-label="收费项目名称（英文）" rows="2" maxlength="500" required data-combined-description="${escapeHtml(line.key)}">${escapeHtml(line.description)}</textarea>`,line.source_kind==='custom' ? `<input class="field-input" aria-label="账期（英文）" maxlength="80" required data-combined-period="${escapeHtml(line.key)}" value="${escapeHtml(line.billing_period)}">` : escapeHtml(line.billing_period),`<label class="invoice-amount-field"><span class="sr-only">${escapeHtml(line.description)}金额（美元）</span><input class="field-input" type="number" min="0" max="21474836.47" step="0.01" required data-combined-amount="${escapeHtml(line.key)}" value="${(line.amount_cents/100).toFixed(2)}"></label>`,`<button class="button secondary compact-action" type="button" data-combined-remove="${escapeHtml(line.key)}" aria-label="移除 ${escapeHtml(line.description)}">移除</button>`])
  const removed=lines.filter(line=>line.excluded)
  const removedList=removed.length ? `<details class="invoice-removed-items"><summary>已移除项目（${removed.length}）</summary>${removed.map(line=>`<div><span>${escapeHtml(line.description)}</span><button class="button secondary compact-action" type="button" data-combined-restore="${escapeHtml(line.key)}">恢复</button></div>`).join('')}</details>` : ''
  layer.innerHTML=`<div class="modal invoice-preview-modal" role="dialog" aria-modal="true" aria-labelledby="combined-invoice-title"><div class="modal-head"><h2 id="combined-invoice-title">合并账单预览</h2><button class="icon-button" type="button" data-combined-close aria-label="关闭预览">×</button></div>${ctx.loading ? '<div class="modal-content"><p>正在读取费用与学生资料…</p></div>' : `<form class="modal-content auth-form" id="combined-invoice-form">${draft ? `<p><strong>${escapeHtml(draft.student.name)}</strong> · ${escapeHtml(gradeLabel(draft.student.grade))} · ${escapeHtml(draft.term.name)}</p><p class="muted">付款人：${escapeHtml(draft.parent.name || '')} · ${escapeHtml(draft.parent.email || '')}</p><div class="form-grid"><label>计费方式<select class="field-input" id="combined-invoice-plan">${(ctx.plan==='pending'?[['pending','按项目付款安排（含续月费用）']]:[['preferred','按申请付款偏好'],['monthly','可月付项目按月，其他按学期'],['semester','所有项目按整学期']]).map(([value,label])=>`<option value="${value}" ${ctx.plan===value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label>账单月份（也用于首期月费）<input class="field-input" type="month" id="combined-invoice-month" value="${escapeHtml(ctx.month)}" ${ctx.plan==='pending'?'disabled':''} required></label></div>${table(rows,['收费项目','账期','金额（美元）','操作'])}<button class="button secondary" type="button" data-combined-add>＋ 新增收费项目</button>${removedList}<p class="tiny">移除原有费用按本张账单免收处理；可在生成前恢复。所有项目名称及金额均可调整；请用英文填写项目名称和账单备注。调整仅用于本张账单。</p><div class="combined-invoice-total"><span>合计</span><strong data-combined-total>${usd(combinedInvoiceTotal(draft,ctx.adjustments,ctx.excludedKeys,ctx.extraLines)/100)}</strong></div><div class="form-grid"><label>付款截止日期<input class="field-input" type="date" id="combined-invoice-due" value="${escapeHtml(ctx.dueOn)}" required></label><label>账单备注（英文）<input class="field-input" id="combined-invoice-notes" value="${escapeHtml(ctx.notes)}" maxlength="2000" placeholder="选填，请使用英文"></label></div><label class="checkbox-label"><input type="checkbox" id="combined-invoice-show-ein" ${ctx.showEin ? 'checked' : ''}> 显示 EIN</label>` : ''}<p id="combined-invoice-error" role="alert">${escapeHtml(ctx.error || '')}</p><div class="modal-actions"><button type="button" class="button secondary" data-combined-close>取消</button><button type="button" class="button secondary" data-combined-reload>重新预览</button><button class="button primary" type="submit" ${!draft || ctx.previewError ? 'disabled' : ''}>确认生成账单</button></div></form>`}</div>`
  layer.querySelectorAll('[data-combined-close]').forEach(button=>button.onclick=()=>{if(!ctx.generating){layer.remove();S.combinedInvoicePreview=null}})
  layer.querySelectorAll('[data-combined-amount],[data-combined-description],[data-combined-period]').forEach(input=>input.oninput=()=>{
    try {readCombinedInvoiceForm(ctx);$('[data-combined-total]').textContent=usd(combinedInvoiceTotal(ctx.draft,ctx.adjustments,ctx.excludedKeys,ctx.extraLines)/100);$('#combined-invoice-error').textContent=''}
    catch(error){$('#combined-invoice-error').textContent=error.message}
  })
  const reload=()=>{try{if(ctx.draft) readCombinedInvoiceForm(ctx);ctx.plan=$('#combined-invoice-plan')?.value || ctx.plan;ctx.month=$('#combined-invoice-month')?.value || ctx.month;void loadCombinedInvoicePreview(ctx)}catch(error){$('#combined-invoice-error').textContent=error.message}}
  $('#combined-invoice-plan')?.addEventListener('change',reload);$('#combined-invoice-month')?.addEventListener('change',reload)
  $('[data-combined-reload]')?.addEventListener('click',reload)
  $('[data-combined-add]')?.addEventListener('click',()=>{
    try {
      readCombinedInvoiceForm(ctx)
      if(ctx.extraLines.length>=100) throw new Error('新增收费项目最多 100 项')
      const id=crypto.randomUUID();ctx.extraLines.push({id,description:'Additional Charge',billing_period:'One-time',amount_cents:0})
      renderCombinedInvoicePreview(ctx);layer.querySelector(`[data-combined-description="custom:${id}"]`)?.focus()
    } catch(error){$('#combined-invoice-error').textContent=error.message}
  })
  layer.querySelectorAll('[data-combined-remove]').forEach(button=>button.onclick=()=>{
    try {
      const key=button.dataset.combinedRemove
      readCombinedInvoiceForm(ctx,key)
      if(ctx.draft.lines.some(line=>line.key===key)) ctx.excludedKeys.push(key)
      renderCombinedInvoicePreview(ctx)
    } catch(error){$('#combined-invoice-error').textContent=error.message}
  })
  layer.querySelectorAll('[data-combined-restore]').forEach(button=>button.onclick=()=>{
    try {readCombinedInvoiceForm(ctx);ctx.excludedKeys=ctx.excludedKeys.filter(key=>key!==button.dataset.combinedRestore);renderCombinedInvoicePreview(ctx)}
    catch(error){$('#combined-invoice-error').textContent=error.message}
  })
  $('#combined-invoice-form')?.addEventListener('submit',async event=>{
    event.preventDefault()
    if(ctx.generating || !ctx.draft || ctx.previewError || S.role!=='admin') return
    try {
      const adjustments=readCombinedInvoiceForm(ctx)
      if(!combinedInvoiceLines(ctx.draft,adjustments,ctx.excludedKeys,ctx.extraLines).some(line=>!line.excluded)) throw new Error('至少保留一项收费项目，金额可以为 0')
      ctx.generating=true;layer.querySelectorAll('button,input,select,textarea').forEach(input=>input.disabled=true)
      const result=isProductionConnected ? await generateCombinedInvoice({...combinedPreviewRequest(ctx),token:ctx.draft.preview_token,adjustments,dueOn:ctx.dueOn,generationKey:ctx.generationKey,notes:ctx.notes,showEin:ctx.showEin,excludedKeys:ctx.excludedKeys,extraLines:ctx.extraLines}) : saveDemoCombinedInvoice(ctx)
      if(isProductionConnected) {
        try {await refreshRemoteData()} catch {layer.remove();S.combinedInvoicePreview=null;toast(`账单 ${result.invoice_number} 已生成，请刷新查看`);return}
      }
      layer.remove();S.combinedInvoicePreview=null;render()
      const invoice=availableInvoices().find(item=>item.id===result.invoice_id)
      if(invoice){$('#modal')?.remove();document.body.insertAdjacentHTML('beforeend',invoiceModal(invoice));modalBind()}
      toast(`账单 ${result.invoice_number} 已生成`)
    } catch(error){ctx.generating=false;ctx.error=error.message || '账单生成失败，请重试';renderCombinedInvoicePreview(ctx)}
  })
}

function saveDemoCombinedInvoice(ctx) {
  const old=availableInvoices().find(invoice=>invoice.generationKey===ctx.generationKey || invoice.generationKeys?.includes(ctx.generationKey))
  if(old) return {invoice_id:old.id,invoice_number:invoiceDisplayNumber(old)}
  const total=combinedInvoiceTotal(ctx.draft,ctx.adjustments,ctx.excludedKeys,ctx.extraLines)
  const student=S.students.find(student=>student.id===ctx.group.studentId)
  const camp=Boolean(ctx.group.apps.length && !ctx.group.transports.length && ctx.group.apps.every(app=>app.courseIds.every(id=>isCamp(courseById(id)))))
  const base=studentMonthInvoiceNumber(student.studentNumber,ctx.month)
  const sequence=camp?Math.max(0,...S.invoices.filter(invoice=>invoice.number?.startsWith(base+'-C')).map(invoice=>Number(invoice.number.slice((base+'-C').length))||0))+1:null
  const number=studentMonthInvoiceNumber(student.studentNumber,ctx.month,sequence),id=crypto.randomUUID()
  const lines=combinedInvoiceLines(ctx.draft,ctx.adjustments,ctx.excludedKeys,ctx.extraLines)
  const existing=S.invoices.find(invoice=>invoice.number===number)
  if(existing){
    if(ctx.plan!=='pending' || ['void','draft'].includes(existing.status) || existing.termId!==ctx.group.termId)throw new Error('此学生本月已有账单，请查看原账单')
    if(existing.checkoutSession)throw new Error('请先取消进行中的银行卡结账，再合并费用')
    existing.items.push(...lines.map(line=>({id:crypto.randomUUID(),description:line.description,amount:line.amount_cents/100,billingPeriod:line.billing_period,applicationId:line.source_kind==='application'?line.source_id:'',transportRequestId:line.source_kind==='transport'?line.source_id:'',source:line})))
    existing.total=Math.round((existing.total+total/100)*100)/100;existing.revision=(existing.revision || 1)+1
    existing.applicationIds=[...new Set([...(existing.applicationIds || []),...ctx.group.apps.map(app=>app.id)])]
    existing.transportRequestIds=[...new Set([...(existing.transportRequestIds || []),...ctx.group.transports.map(bus=>bus.id)])]
    existing.snapshot={...existing.snapshot,lines:[...(existing.snapshot?.lines || []),...lines],show_ein:ctx.showEin,school:{...existing.snapshot?.school,...(ctx.showEin?{ein:invoiceSchoolEin}:{})}}
    if(!ctx.showEin)delete existing.snapshot.school.ein
    existing.status=existing.paid>=existing.total?'paid':existing.paid>0?'partial':'unpaid'
    existing.due=ctx.dueOn;existing.billingNotes=ctx.notes;existing.generationKeys=[...(existing.generationKeys || []),ctx.generationKey]
    if(lines.some(line=>line.period_key===ctx.month))existing.invoiceType='monthly'
    return {invoice_id:existing.id,invoice_number:number,created:true}
  }
  const invoice={id,number,generationKey:ctx.generationKey,termId:ctx.group.termId,studentId:ctx.group.studentId,parentId:ctx.group.parentId,
    parent:ctx.draft.parent.name,student:ctx.draft.student.name,studentGrade:ctx.draft.student.grade,parentEmail:ctx.draft.parent.email,parentPhone:ctx.draft.parent.phone,
    applicationId:ctx.group.apps[0]?.id || '',applicationIds:ctx.group.apps.map(app=>app.id),transportRequestIds:ctx.group.transports.map(request=>request.id),
    snapshot:{...ctx.draft,lines,show_ein:ctx.showEin,school:{name:'Glimmer Grove Academy',address:invoiceSchoolAddress,phone:'512-200-5002',zelle:config.zelleRecipientEmail,...(ctx.showEin ? {ein:invoiceSchoolEin} : {})}},billingNotes:ctx.notes,
    items:lines.map(line=>({description:line.description,amount:line.amount_cents/100,billingPeriod:line.billing_period,applicationId:line.source_kind==='application' ? line.source_id : '',transportRequestId:line.source_kind==='transport' ? line.source_id : '',source:line})),
    issuedOn:new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'}),due:ctx.dueOn,total:total/100,paid:0,status:total===0 ? 'paid' : 'unpaid',item:'合并账单',invoiceType:lines.some(line=>line.period_key===ctx.month) ? 'monthly' : 'semester',periodKey:ctx.month,periodLabel:ctx.draft.term.name}
  S.invoices.unshift(invoice)
  ctx.group.apps.forEach(app=>{app.paymentPlan=lines.some(line=>line.source_id===app.id && line.component==='tuition' && line.period_key===ctx.month) ? 'monthly' : 'semester'})
  return {invoice_id:id,invoice_number:number,created:true}
}

async function openChildDeletion(studentId) {
  const student = S.students.find(child => child.id === studentId)
  if (!canDeleteChild(student)) return toast('只有建立档案的家长或管理员可以移除孩子档案')
  if (S.childDeletionOpening || $('#student-delete-layer')) return
  S.childDeletionOpening = true
  const previousFocus = document.activeElement
  try {
    const summary = isProductionConnected ? await studentDeletionSummary(studentId) : {
      name:student.name,
      applicationCount:S.applications.filter(item => item.studentId === studentId).length,
      enrollmentCount:S.enrollments.filter(item => item.studentId === studentId).length,
      transportCount:S.transportRequests.filter(item => item.studentId === studentId).length,
      invoiceCount:S.invoices.filter(item => item.studentId === studentId).length
    }
    const blocked = ['applicationCount','enrollmentCount','transportCount','invoiceCount'].some(key => Number(summary[key] || 0)>0)
    document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="student-delete-layer"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="student-delete-heading"><div class="modal-head"><h2 id="student-delete-heading">${blocked ? '无法移除档案' : '确认移除档案'}</h2><button class="icon-button" type="button" data-child-delete-cancel aria-label="关闭移除确认">×</button></div><form class="modal-content auth-form" id="student-delete-form"><p>孩子：<strong>${escapeHtml(summary.name)}</strong></p><p>已有 ${summary.applicationCount} 条课程申请、${summary.enrollmentCount} 条报名、${summary.transportCount || 0} 条校车申请、${summary.invoiceCount} 张账单。</p><p class="child-delete-warning">${blocked ? '此孩子已有申请、报名或账单记录，不能移除。相关资料与操作保持原样。' : '此档案没有报名或账单记录。移除后将从日常孩子列表隐藏，不能自行恢复。'}</p>${blocked ? '' : '<label>请输入孩子完整姓名，确认移除<input class="field-input" id="student-delete-name" required autocomplete="off" value=""></label>'}<div class="admin-actions"><button class="button secondary" type="button" data-child-delete-cancel>${blocked ? '关闭' : '取消'}</button>${blocked ? '' : '<button class="button child-delete-button" type="submit" id="student-delete-confirm" disabled>确认移除</button>'}</div></form></div></div>`)
    const layer = $('#student-delete-layer')
    const input = $('#student-delete-name')
    const submit = $('#student-delete-confirm')
    let busy = false
    const close = () => {if (!busy) {layer.remove();if(previousFocus?.isConnected) previousFocus.focus()}}
    layer.querySelectorAll('[data-child-delete-cancel]').forEach(button => {button.onclick = close})
    layer.addEventListener('keydown',event => {
      if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();close()}
      if (event.key === 'Tab') {
        const fields = Array.from(layer.querySelectorAll('input,button')).filter(el => !el.disabled)
        const first=fields[0],last=fields.at(-1)
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last?.focus()}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first?.focus()}
      }
    })
    if (blocked) {layer.querySelector('[data-child-delete-cancel]').focus();return}
    input.oninput = () => {submit.disabled = busy || input.value !== summary.name}
    $('#student-delete-form').onsubmit = async event => {
      event.preventDefault()
      if (busy || input.value !== summary.name) return
      busy = true;submit.disabled = true;input.disabled = true
      layer.querySelectorAll('[data-child-delete-cancel]').forEach(button => {button.disabled = true})
      try {
        if (isProductionConnected) await confirmStudentDeletion(studentId,input.value)
        student.deletedAt = new Date().toISOString()
        for (const key of ['courseStudentFilter','applicationStudentId','transportStudentId']) if (S[key] === studentId) S[key] = ''
        layer.remove();$('#modal')?.remove();S.page='children';render()
        toast('孩子档案已移除')
        if (isProductionConnected) {try {await refreshRemoteData();render()} catch {toast('孩子档案已移除，请刷新查看最新资料')}}
      } catch (error) {
        busy=false;input.disabled=false;submit.disabled=input.value!==summary.name
        layer.querySelectorAll('[data-child-delete-cancel]').forEach(button => {button.disabled=false})
        toast(error.message || '删除失败，请稍后重试')
      }
    }
    input.focus()
  } catch (error) {toast(error.message || '无法读取孩子档案，请稍后重试')}
  finally {S.childDeletionOpening=false}
}

async function handleStudentSubmit(event) {
  event.preventDefault()
  const form=event.currentTarget
  if(S.studentSaving || form.dataset.saving==='true')return
  if(form.dataset.saved==='true')return toast('孩子档案已保存，请刷新页面查看，请勿重复添加')
  if ($('#profile-student-id')?.value && !canEditChild($('#profile-student-id').value)) return toast('当前权限只能查看孩子资料')
  const submit=form.querySelector('[type="submit"]')
  const previousLabel=submit?.textContent
  S.studentSaving=true;form.dataset.saving='true'
  if(submit){submit.disabled=true;submit.textContent='正在保存…'}
  const requestId=form.dataset.saveRequest ||= crypto.randomUUID()
  let persisted=false
  const modal = $('#modal')
  const firstName = $('#profile-student-first-name')?.value.trim()
  const lastName = $('#profile-student-last-name')?.value.trim()
  const student = {
    id: $('#profile-student-id')?.value || '',
    fullName: [firstName, lastName].filter(Boolean).join(' '),
    grade: normalizeGradeLabel($('#profile-student-grade')?.value.trim()),
    gradeSchoolYear: S.students.find(item => item.id === $('#profile-student-id')?.value)?.gradeSchoolYear,
    reviewTermId: $('#student-review-term')?.value || '',
    confirmReview: $('#student-term-review')?.checked === true,
    school: $('#profile-student-school')?.value.trim(),
    birthdate: S.students.find(item => item.id === $('#profile-student-id')?.value)?.birthdate || '',
    allergies: $('#profile-student-allergies')?.value.trim(),
    pediatrician: $('#profile-pediatrician')?.value.trim(),
    pediatricianPhone: $('#profile-pediatrician-phone')?.value.trim(),
    notes: $('#profile-student-notes')?.value.trim()
  }
  if (student.school === '__other__') student.school = $('#profile-student-other-school')?.value.trim()
  try {
    if (!firstName || !lastName || !student.grade || !student.school) throw new Error('请填写孩子 名字、姓氏、年级和学校')
    if (student.reviewTermId && !student.confirmReview) throw new Error('请核对资料并勾选本学期确认后再保存')
    if (!student.pediatrician || !student.pediatricianPhone || !student.allergies) throw new Error('请填写儿医姓名／诊所、儿医联系电话和过敏信息；没有过敏请填写“无”或 None')
    const rawContacts=rawEmergencyContacts($('#student-emergency'))
    const contacts = validateEmergencyContacts(rawContacts)
    const profileContacts=validateEmergencyContacts(rawContacts.filter(contact=>contact.saveToProfile),{allowEmpty:true})
    const profileDefaults=profileContacts.length?mergeProfileEmergencyContacts(ownParentProfile()?.emergency_contacts || [],profileContacts):null
    Object.assign(student,{emergencyContacts:contacts,emergencyContact:contacts[0].name,emergencyPhone:contacts[0].phone,emergencyRelationship:contacts[0].relationship})
    const sharedEmails = $('#student-sharing-options') ? $$('[name="student-share-email"]:checked').map(input => input.value) : null
    if (isProductionConnected) {
      await saveStudentProfile({ student, sharedEmails, profileContacts, requestId })
      persisted=true;form.dataset.saved='true'
      await refreshRemoteData()
    } else {
      if(profileContacts.length)ownParentProfile().emergency_contacts=profileDefaults
      const existing = S.students.find((item) => item.id === student.id)
      const payload = {
        id: student.id || `stu-${Math.floor(Math.random() * 9000 + 1000)}`,
        parentId: existing?.parentId || S.user?.id,
        name: student.fullName,
        grade: student.grade,
        school: student.school,
        birthdate: student.birthdate,
        allergies: student.allergies,
        emergencyContact: student.emergencyContact,
        emergencyRelationship: student.emergencyRelationship,
        emergencyPhone: student.emergencyPhone,
        emergencyContacts: student.emergencyContacts.map(contact=>({...contact})),
        pediatrician: student.pediatrician,
        pediatricianPhone: student.pediatricianPhone,
        notes: student.notes
      }
      if (existing) Object.assign(existing, payload)
      else S.students.push(payload)
      if (student.confirmReview && student.reviewTermId) S.studentReviews[`${payload.id}:${student.reviewTermId}`] = true
      if (sharedEmails !== null) S.parentSharingAccounts.forEach(account => {
        account.student_ids = (account.student_ids || []).filter(id => id !== payload.id)
        if (sharedEmails.includes(account.email)) account.student_ids.push(payload.id)
      })
      persisted=true;form.dataset.saved='true'
    }
    modal?.remove()
    S.page = 'children'
    render()
    toast(student.confirmReview ? '孩子资料已保存，本学期资料已确认' : '孩子档案已保存')
  } catch (error) {
    toast(persisted?'孩子档案已保存，但列表暂未正常显示。请刷新页面查看，请勿重复添加。':error.message || '孩子档案保存失败')
  } finally {
    S.studentSaving=false;form.dataset.saving='false'
    if(submit){submit.disabled=persisted;submit.textContent=persisted?'已保存，请刷新查看':previousLabel}
  }
}

const availableTransportDestinations = () => S.transportDestinations.filter((item) => item.term_id === activeTerm()?.id)
const destinationPriceLabel = (item) => `$${(item.semester_fee_cents / 100).toFixed(2)} / 学期${item.monthly_fee_cents == null ? '' : ` / $${(item.monthly_fee_cents / 100).toFixed(2)} / 月`}`

function copyableDestinationsForTerm(termId) {
  const termIds = copyableTermIds(availableTerms(), termId)
  return S.transportDestinations.filter((item) => termIds.includes(item.term_id))
    .sort((left, right) => termIds.indexOf(left.term_id) - termIds.indexOf(right.term_id)
      || left.school_name.localeCompare(right.school_name, 'zh-CN', { numeric: true }))
}

function destinationCopyOptions(termId) {
  const sources = copyableDestinationsForTerm(termId)
  return '<option value="">不复制，手动填写</option>' + (sources.length
    ? sources.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.school_name)} · ${escapeHtml(termDisplayName(availableTerms().find((term) => term.id === item.term_id)))}</option>`).join('')
    : '<option disabled>所选学期及上一学期暂无可复制的目的地</option>')
}

function copyDestinationToForm(sourceId) {
  if (S.role !== 'admin') return
  const source = copyableDestinationsForTerm($('#destination-term')?.value).find((item) => item.id === sourceId)
  if (!source) return
  $('#destination-school').value = source.school_name
  $('#destination-semester').value = source.semester_fee_cents / 100
  $('#destination-monthly').value = source.monthly_fee_cents == null ? '' : source.monthly_fee_cents / 100
}

function transportDestinationModal() {
  const selectedTerm = S.termFilter !== 'all' ? S.termFilter : activeTerm()?.id
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><h2>新增目的地</h2><button class="icon-button" data-close>×</button></div>
    <form class="modal-content auth-form" id="transport-destination-form">
      <label>学期<select class="field-input" id="destination-term" required><option value="">请选择学期</option>${availableTerms().map((term) => `<option value="${escapeHtml(term.id)}" ${selectedTerm === term.id ? 'selected' : ''}>${escapeHtml(term.name)}</option>`).join('')}</select></label>
      <label>复制已有目的地（可选）<select class="field-input" id="destination-copy-source">${destinationCopyOptions(selectedTerm)}</select></label><p class="muted">仅列出所选学期和上一学期的目的地。复制后可继续修改，保存为所选学期的新目的地。</p>
      <label>学校名称<input class="field-input" id="destination-school" required maxlength="200"></label>
      <div class="form-grid"><label>费用/每学期<input class="field-input" id="destination-semester" type="number" min="0" step="0.01" required></label><label>费用/每月（选填）<input class="field-input" id="destination-monthly" type="number" min="0" step="0.01"></label></div>
      <div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">保存目的地</button></div>
    </form></div></div>`
}

async function handleTransportDestinationSubmit(event) {
  event.preventDefault()
  if (S.role !== 'admin') return
  const submit = event.currentTarget.querySelector('[type="submit"]')
  try {
    const termId = $('#destination-term').value
    const name = $('#destination-school').value.trim()
    if (!termId || !name) throw new Error('请填写学期和学校名称')
    const price = parseTuition($('#destination-semester').value, $('#destination-monthly').value)
    if (S.transportDestinations.some((item) => item.term_id === termId && item.school_name.trim().toLowerCase() === name.toLowerCase())) throw new Error('这个学期已存在同名目的地')
    const destination = { term_id: termId, school_name: name, semester_fee_cents: Math.round(price.semester * 100), monthly_fee_cents: price.monthly == null ? null : Math.round(price.monthly * 100) }
    submit.disabled = true
    if (isProductionConnected) {
      await saveTransportDestination(destination)
      await refreshRemoteData()
    } else S.transportDestinations.push({ id: `destination-${crypto.randomUUID()}`, ...destination })
    $('#modal')?.remove()
    render()
    toast('目的地已新增')
  } catch (error) { toast(error.message || '目的地保存失败'); submit.disabled = false }
}

function transportPriceForSchool(schoolName) {
  const destination = resolveTransportDestination(S.transportDestinations,activeTerm()?.id,schoolName)
  if (destination) return destinationPriceLabel(destination)
  return S.destinationError ? '校车价格暂时无法读取，请刷新重试' : '当前学期未设置该学校的校车价格，请联系学校'
}

function transportSchoolLogo(school) {
  const logo=schoolLogoFor(school)
  return logo ? `<img src="${logo.src}" ${logo.markOnly ? 'class="school-logo-mark"' : ''} alt="${escapeHtml(logo.name)} 标志" width="64" height="64" decoding="async">` : '校'
}

function bindTransportLogoFallback() {
  const holder=$('#transport-school-logo')
  const img=holder?.querySelector('img')
  if(img) {
    const fallback=()=>{if(holder.contains(img)) holder.textContent='校'}
    img.addEventListener('error',fallback,{once:true})
    if(img.complete && !img.naturalWidth) fallback()
  }
}

function updateTransportPrice() {
  const priceBox = $('#transport-price')
  const schoolBox = $('#transport-school-summary')
  const studentId = $('#transport-student')?.value
  const student = S.students.find((item) => item.id === studentId)
  const destination = resolveTransportDestination(S.transportDestinations,activeTerm()?.id,student?.school,$('#transport-destination')?.value)
  const school = destination?.school_name || student?.school || ''
  if (schoolBox) schoolBox.textContent = school || '学校待填'
  const logo=$('#transport-school-logo')
  if(logo) {logo.innerHTML=transportSchoolLogo(school);bindTransportLogoFallback()}
  if (priceBox) priceBox.textContent = destination ? destinationPriceLabel(destination) : school ? transportPriceForSchool(school) : '请先补全孩子学校'
}

async function handleAuthSubmit(event) {
  event.preventDefault()
  const email = $('#auth-email')?.value.trim()
  const password = $('#auth-password')?.value
  const firstName = $('#auth-first-name')?.value.trim()
  const lastName = $('#auth-last-name')?.value.trim()
  const fullName = [firstName, lastName].filter(Boolean).join(' ')
  const phone = $('#auth-phone')?.value.trim()
  const wasSignup = S.authMode === 'signup'
  try {
    if(wasSignup && S.registrationSettings.open!==true)throw new Error(registrationClosedMessage)
    if (wasSignup && (!firstName || !lastName)) {
      throw new Error('请填写家长 名字 和 姓氏')
    }
    if (wasSignup) parentProfileValues(fullName, phone)

    if (!isProductionConnected) {
      const demoFullName = fullName || email?.split('@')[0] || 'Demo Parent'
      S.user = createDemoParentUser({ email, fullName: demoFullName, phone })
      const existingProfile = S.profiles.find((profile) => profile.id === S.user.id)
      const profile = { id: S.user.id, role: existingProfile?.role || 'parent', full_name: demoFullName, email, phone: phone || '' }
      if (existingProfile && wasSignup) Object.assign(existingProfile, profile)
      else if (existingProfile) Object.assign(profile, existingProfile)
      else S.profiles.push(profile)
      const boundTeacher = S.teachers.find((teacher) => teacher.active && teacher.profile_id === S.user.id && teacher.invitation_accepted_at)
      applyPortalIdentity(boundTeacher ? { ...profile, roles: ['teacher','parent'], defaultRole: 'teacher' } : profile)
      S.authMode = 'login'
      if (S.role === 'parent' && parentProfileNeedsCompletion(ownParentProfile())) S.page = 'parent-profile'
      render()
      toast(wasSignup ? '家长账号已创建' : '登录成功')
      return
    }

    S.loading = true
    render()
    const result = S.authMode === 'signup'
      ? await signUpParent({ email, fullName, phone })
      : await signInParent(email, password)
    S.user = result.session?.user || (result.session ? result.user : null)
    if (!result.session) {
      S.loading = false
      S.authMode = 'login'
      S.confirmationEmail = email
      render()
      toast('验证邮件已发送，请从邮件链接设置并确认密码。')
      return
    }
    const profile = await ensureCurrentUserProfile(S.user)
    S.confirmationEmail = ''
    applyPortalIdentity(profile)
    await refreshRemoteData()
    if (S.role === 'parent' && parentProfileNeedsCompletion(ownParentProfile())) S.page = 'parent-profile'
    S.loading = false
    render()
    toast(S.authMode === 'signup' ? '家长账号已创建' : '登录成功')
  } catch (error) {
    S.loading = false
    render()
    toast(errorLabel(error.message) || '登录失败')
  }
}

async function handleGoogleAuth() {
  if (!isProductionConnected) {
    toast('Google 登录需要连接 Supabase 后在线上测试')
    return
  }
  try {
    S.loading = true
    render()
    await signInWithGoogle()
  } catch (error) {
    S.loading = false
    render()
    toast(error.message || 'Google 登录失败')
  }
}

async function handleSignOut() {
  if (isProductionConnected) {
    await signOutParent()
    resetParentAvatarDraft()
    S.parentAvatarUrl = ''
    S.user = null
    S.role = 'parent'
    S.roles = ['parent']
    S.page = 'home'
    render()
    toast('已退出登录')
    return
  }
  toast('演示账号已退出')
  S.user = null
  resetParentAvatarDraft()
  S.parentAvatarUrl = ''
  S.role = 'parent'
  S.roles = ['parent']
  S.page = 'home'
  S.authMode = 'login'
  render()
}

function filterCourses() {
  if (!['courses', 'camp'].includes(S.page)) return
  const filters = catalogFilters()
  const query = filters.query.trim().toLowerCase()
  const student = S.students.find((item) => item.id === S.courseStudentFilter)
  const cards = $$('.course-card')
  cards.forEach((card) => {
    const course = courseById(card.dataset.courseId)
    const grades = courseEligibleGrades(course)
    const eligible = (!filters.grade || !grades.length || grades.includes(filters.grade)) && (S.role !== 'parent' || !student || courseFitsStudent(course, student))
    card.hidden = !(eligible && (!filters.category || card.dataset.cat === filters.category) && card.dataset.key.toLowerCase().includes(query))
  })
  const comparator = createCourseComparator(courses, { sort: filters.sort, titleOf: courseDisplayTitle, gradesOf: courseEligibleGrades })
  cards.sort((left, right) => comparator(courseById(left.dataset.courseId), courseById(right.dataset.courseId))).forEach((card) => card.parentElement.append(card))
  if ($('#course-filter-empty')) $('#course-filter-empty').hidden = cards.some((card) => !card.hidden)
}

async function checkoutRequest(path, invoiceId) {
  if (S.role !== 'admin' && invoiceHasDeletedCourse(availableInvoices().find((item) => item.id === invoiceId))) throw new Error('相关课程已删除，付款操作已关闭')
  if (!isProductionConnected) throw new Error('本地演示不收取实际款项，请在 Stripe 测试环境测试')
  const supabase = await getSupabase()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('请先登录')
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ invoiceId }) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || '付款请求失败')
  return data
}

async function startStripeCheckout(invoiceId, button) {
  button.disabled = true
  try {
    const data = await checkoutRequest('/api/create-checkout-session', invoiceId)
    window.location.assign(data.url)
  } catch (error) { toast(error.message); button.disabled = false }
}

async function cancelStripeCheckout(invoiceId, button) {
  button.disabled = true
  try {
    await checkoutRequest('/api/cancel-checkout-session', invoiceId)
    await refreshRemoteData()
    $('#modal')?.remove()
    render()
    toast('银行卡结账已取消，现在可以调整账单或使用 抵扣余额')
  } catch (error) { toast(error.message); button.disabled = false }
}

function paymentPanel(total, invoiceId) {
  const historicalInvoice = availableInvoices().find((item) => item.id === invoiceId)
  if (S.role !== 'admin' && isDeletedChild(historicalInvoice?.studentId)) return '<p class="course-readonly-notice">孩子档案已移除，此账单仅供查看历史，缴费和 抵扣余额 操作已关闭。</p>'
  if (S.role === 'parent' && !canPayChild(historicalInvoice?.studentId)) return '<p class="course-readonly-notice">当前权限为“仅查看”，可以查看账单和付款记录，不能缴费或抵扣 抵扣余额。</p>'
  if (S.role !== 'admin' && invoiceHasDeletedCourse(historicalInvoice)) return '<p class="course-readonly-notice">相关课程已标记为已删除，此账单仅供查看，付款和 抵扣余额 操作已关闭。</p>'
  const invoice = availableInvoices().find((item) => item.id === invoiceId)
  const balance = invoice?.liveBalance ?? Math.max(0, (invoice?.total ?? total) - (invoice?.paid || 0))
  if (!balance) return `<div class="demo-payment"><div><strong>账单已付清</strong>${invoice?.credit ? `<p>抵扣余额 已抵扣 ${usd(invoice.credit)}</p>` : ''}</div></div>`
  const credit = !S.creditError && creditBalance(invoice?.studentId) > 0 && !invoice?.checkoutSession
    ? `<button class="button secondary" data-apply-credit="${invoiceId}">使用该学生抵扣余额</button>` : ''
  const credited = invoice?.credit ? `<p>抵扣余额 已抵扣 ${usd(invoice.credit)}</p>` : ''
  if (config.paymentMode === 'stripe') {
    return `<div class="demo-payment"><div><strong>待支付 ${usd(balance)}</strong>${credited}${credit}${S.role === 'parent' ? `<button class="button primary" data-stripe-checkout="${invoiceId}">银行卡付款 / Stripe</button>` : ''}${invoice?.checkoutSession ? `<button class="button secondary" data-cancel-checkout="${invoiceId}">取消银行卡结账</button>` : ''}</div></div>`
  }
  return `<div class="zelle-box">
    <div><strong>Zelle</strong><span>请按以下信息付款，学校确认到账后报名完成。</span></div>
    <div class="zelle-grid">
      <div><small>收款人</small><b>${config.zelleRecipientName}</b></div>
      <div><small>收款账号</small><b>${config.zelleRecipientEmail}</b></div>
      <div><small>付款金额</small><b>${usd(balance)}</b></div>
      <div><small>付款备注</small><b>${escapeHtml(invoice?.student || '')} · ${escapeHtml(invoiceDisplayNumber(invoice))}</b></div>
    </div>
    ${credited}${credit}<p class="tiny">付款后请保留银行 reference / confirmation。管理员会在财务页手动确认收款。</p>
  </div>`
}

function modalBind(course) {
  bindAdminCourseChanges()
  bindInvoiceVersions()
  bindInvoiceEmail()
  bindInvoiceEditor()
  $$('[data-child-delete]').forEach(button => button.onclick = () => openChildDeletion(button.dataset.childDelete))
  bindEmergencyContactEditors()
  bindStudentFamilyContacts()
  $('#parent-remove-confirm')?.addEventListener('click', handleRemoveSharedParent)
  const modal = $('#modal')
  $('#transport-destination-form')?.addEventListener('submit', handleTransportDestinationSubmit)
  $('#destination-copy-source')?.addEventListener('change', (event) => copyDestinationToForm(event.target.value))
  $('#destination-term')?.addEventListener('change', (event) => {
    $('#destination-copy-source').innerHTML = destinationCopyOptions(event.target.value)
  })
  $$('[data-course-delete]').forEach((button) => button.onclick = () => beginCourseDeletion(button))
  $('#course-copy-source')?.addEventListener('change', (event) => copyCourseToForm(event.target.value))
  $('#course-term')?.addEventListener('change', (event) => {
    $('#term-billing-months').value = termBillingMonths(event.target.value)
    const sourceSelect = $('#course-copy-source')
    if (sourceSelect) sourceSelect.innerHTML = courseCopyOptions(event.target.value, $('#course-form').dataset.courseKind === 'camp')
  })
  $$('[data-apply-credit]').forEach((button) => button.onclick = () => applyInvoiceCredit(button.dataset.applyCredit, button))
  $$('[data-stripe-checkout]').forEach((button) => button.onclick = () => startStripeCheckout(button.dataset.stripeCheckout, button))
  $$('[data-cancel-checkout]').forEach((button) => button.onclick = () => cancelStripeCheckout(button.dataset.cancelCheckout, button))
  $$('[data-close]').forEach((button) => button.onclick = () => modal.remove())
  $('#course-form')?.addEventListener('submit', handleCourseSubmit)
  $('#teacher-form')?.addEventListener('submit', handleTeacherSubmit)
  $('#term-form')?.addEventListener('submit', handleTermSubmit)
  $('#student-form')?.addEventListener('submit', handleStudentSubmit)
  $('#invoice-edit-form')?.addEventListener('submit', handleInvoiceEditSubmit)
  $$('[data-invoice-edit]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.invoiceEdit)
    $('#modal')?.remove()
    document.body.insertAdjacentHTML('beforeend', invoiceEditModal(invoice))
    modalBind()
  })
  $('#profile-student-school')?.addEventListener('change', (event) => {
    const other = event.target.value === '__other__'
    $('#other-school-field').hidden = !other
    $('#profile-student-other-school').required = other
  })
  $$('[data-invoice-confirm]').forEach((button) => button.onclick = () => {
    const invoice = availableInvoices().find((item) => item.id === button.dataset.invoiceConfirm)
    if (!invoice) return toast('找不到这张账单')
    $('#modal')?.remove()
    document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice))
    modalBind()
  })
  $('[data-payment-confirm-submit]')?.addEventListener('click', handlePaymentConfirmSubmit)
  if (!course) return

  let step = 1
  const initialStudent = activeChildren().find((student) => canEditChild(student.id) && student.id === S.applicationStudentId && courseFitsStudent(course, student) && !hasActiveCourseApplication(student.id, course.id)) || activeChildren().find((student) => canEditChild(student.id) && courseFitsStudent(course, student) && !hasActiveCourseApplication(student.id, course.id))
  const draft = { student: {}, selectedStudentId: initialStudent?.id || '', paymentPreference: '一次性付清', note: '', busService: false, ...readFeeSelection({}) }
  $$('[data-student-pick]').forEach((button) => {
    button.onclick = () => {
      const student = S.students.find((item) => item.id === button.dataset.studentPick)
      if (!student) return
      draft.selectedStudentId = student.id
      $$('[data-student-pick]').forEach((item) => item.classList.toggle('selected', item === button))
    }
  })
  $('#next').onclick = async () => {
    if (courseIsDeleted(courseById(course.id))) return toast('课程已删除，无法继续申请')
    if (step === 1) {
      const student = S.students.find(child => child.id === draft.selectedStudentId)
      if (!student || !canEditChild(student.id)) return toast('请选择有管理权限的孩子')
      if (studentNeedsTermReview(student)) return openStudentTermReview(student)
    }
    step += 1
    $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
    if (step === 2) {
      const selected = S.students.find((student) => student.id === draft.selectedStudentId)
      if (!courseFitsStudent(course, selected)) {
        step = 1
        return toast('这个孩子的年级不在课程适用范围内')
      }
      draft.student = {
        id: selected?.id,
        fullName: selected?.name,
        grade: normalizeGradeLabel(selected?.grade),
        birthdate: normalizeBirthdate(selected?.birthdate || ''),
        school: selected?.school || '',
        allergies: selected?.allergies || ''
      }
      if (!draft.student.id || !draft.student.fullName || !draft.student.grade || !draft.student.school) {
        step = 1
        $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
        toast('请先选择已填写姓名、年级和学校的孩子')
        return
      }
      if (draft.student.id && hasActiveCourseApplication(draft.student.id, course.id)) {
        step = 1
        $$('.steps span').forEach((item, index) => item.classList.toggle('active', index < step))
        toast('这个孩子已经申请过这门课，请选择另一个孩子或添加新孩子')
        return
      }
      const bookChoice = courseFeeCheckboxes(course,'parent-fee')
      const months = course.billingMonths || applicationBillingMonths({ termId: course.termId }) || 4.5
      const priceInfo = courseAllowsMonthly(course)
        ? `<div><span>学费/每学期</span><b>${usd(courseSemesterTuition(course, months))}</b></div><div><span>学费/每月</span><b>${usd(courseMonthlyTuition(course))}</b></div>`
        : `<div><span>学费/每学期</span><b>${usd(courseSemesterTuition(course, months))}</b></div>`
      const preferenceOptions = courseAllowsMonthly(course)
        ? '<option value="一次性付清">一次性付清</option><option value="按月支付">按月支付</option>'
        : '<option value="一次性付清">一次性付清</option>'
      $('#flow').innerHTML = `<h3>申请信息</h3><div class="order-box">${priceInfo}</div>${course.allowTrial && !isCamp(course) ? '<div class="order-box"><label class="checkbox-label"><input type="checkbox" id="parent-request-trial">申请试课</label><p class="tiny">试课申请仍需学校审核。试课期间暂不为这门课程开账单，确认继续就读后由学校安排开票。</p></div>' : ''}${bookChoice}<label class="field-label">付款偏好</label><select class="field-input" id="payment-preference" required>${preferenceOptions}</select><label class="field-label">家长备注</label><textarea id="parent-note" class="demo-textarea" placeholder="可填写学习背景或其他需要学校了解的信息（选填）"></textarea>`
    } else if (step === 3) {
      draft.busService = false
      draft.isTrial = course.allowTrial===true && !isCamp(course) && $('#parent-request-trial')?.checked===true
      Object.assign(draft,readCourseFeeCheckboxes(course,'parent-fee'))
      draft.paymentPreference = $('#payment-preference')?.value || '一次性付清'
      draft.note = [`付款偏好：${draft.paymentPreference}`, $('#parent-note')?.value.trim() || '家长已提交申请，等待学校确认。'].filter(Boolean).join('\n')
      const months = course.billingMonths || applicationBillingMonths({ termId: course.termId }) || 4.5
      const confirmPrice = courseAllowsMonthly(course)
        ? `${usd(courseSemesterTuition(course, months))} / 学期；${usd(courseMonthlyTuition(course))} / 月`
        : `${usd(courseSemesterTuition(course, months))} / 学期`
      $('#flow').innerHTML = `<div class="order-box"><h3>提交前确认</h3><div><span>${courseDisplayTitle(course)}</span><b>${draft.isTrial?'申请试课':'申请'}</b></div><div><span>价格</span><b>${confirmPrice}</b></div><div><span>付款偏好</span><b>${draft.paymentPreference}</b></div>${courseFees(course).filter(fee=>draft['include'+fee.key[0].toUpperCase()+fee.key.slice(1)+'Fee']).map(fee=>`<div><span>${fee.label}</span><b>${usd(fee.amount)}</b></div>`).join('')}<div><span>付款</span><b>${draft.isTrial?'试课期间暂不开票':'暂未开票'}</b></div><hr><p class="tiny">${draft.isTrial?'学校审核试课申请后安排试课，确认继续就读后再安排这门课的账单。':'提交后学校会处理申请。学校审核通过并公开用于付款的账单后，即可查看账单和 Zelle/Stripe 付款信息。'}</p></div>`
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
            isTrial: draft.isTrial,
            busService: draft.busService,
            ...Object.fromEntries(courseFeeTypes.map(({key})=>['include'+key[0].toUpperCase()+key.slice(1)+'Fee',draft['include'+key[0].toUpperCase()+key.slice(1)+'Fee']]))
          })
          await refreshRemoteData()
        } else {
          const termId = activeTerm()?.id
          const existingApp = activeApplicationForStudentTerm(draft.student.id, termId,course.id)
          if (existingApp) {
            if (!existingApp.courseIds.includes(course.id)) existingApp.courseIds.push(course.id)
            existingApp.status = ['payment_open', 'invoiced'].includes(existingApp.status) ? 'submitted' : existingApp.status
            Object.assign(existingApp,readFeeSelection(draft))
            existingApp.isTrial=draft.isTrial
            existingApp.paymentOpen = false
            existingApp.paymentPreference = draft.paymentPreference || existingApp.paymentPreference
            existingApp.notes = [existingApp.notes, draft.note].filter(Boolean).join('\n\n')
            S.invoices = S.invoices.filter((invoice) => invoice.applicationId !== existingApp.id || invoice.status === 'paid')
          } else {
            const previous=S.applications.find(app=>app.studentId===draft.student.id && app.termId===termId && app.courseIds.includes(course.id) && !app.supersededAt && app.status==='withdrawn')
            if(previous){previous.supersededAt=new Date().toISOString();recordDemoRequestEvent('course',previous,'replaced')}
            S.applications.unshift({
              id: `app-${crypto.randomUUID()}`,
              replacesApplicationId:previous?.id || null,
              parent: activeParentName(),
              parentId: S.user?.id,
              parentEmail: activeParentEmail(),
              studentId: draft.student.id,
              termId,
              student: draft.student.fullName,
              grade: draft.student.grade,
              courseIds: [course.id],
              status: 'submitted',
              isTrial: draft.isTrial,
              notes: draft.note,
              paymentPreference: draft.paymentPreference,
              ...readFeeSelection(draft),
              paymentOpen: false,
              createdAt: '刚刚'
            })
            recordDemoRequestEvent('course',S.applications[0],'submitted')
          }
        }
        modal.remove()
        S.applicationStudentId = draft.student.id
        S.courseStudentFilter = draft.student.id
        S.page = isCamp(course) ? 'camp' : 'courses'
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

function openParentWithdrawal(payload) {
  if($('#parent-withdraw-layer')) return
  const [kind,id]=payload.split(':')
  const request=(kind==='course' ? S.applications : S.transportRequests).find(item=>item.id===id)
  if(!request || request.status==='withdrawn') return
  const editable=canEditChild(request.studentId)
  const reviewOpen=kind==='course' ? ['submitted','under_review'].includes(request.status) && !request.decidedAt : request.status==='pending' && !request.supersededAt
  const coursesText=kind==='course' ? request.courseIds.map(courseId=>courseDisplayTitle(courseById(courseId))).filter(Boolean).join('、') : request.schoolName
  const previousFocus=document.activeElement
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="parent-withdraw-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="parent-withdraw-heading"><div class="modal-head"><h2 id="parent-withdraw-heading">${editable && reviewOpen ? '确认撤回申请？' : '请联系学校撤回'}</h2></div><div class="modal-content"><p>${escapeHtml(request.student)} · ${escapeHtml(coursesText)}</p><p id="parent-withdraw-description">${!editable ? '只有有共同管理权限的家长可以自行撤回，请联系档案建立者或学校。' : reviewOpen ? kind==='course' ? '将撤回这门课程的申请，不影响其他课程。历史记录会保留，如有需要可重新提交。' : '将撤回此校车申请。历史记录会保留，如有需要可重新提交。' : '学校已完成审核，请联系学校撤回申请。'}</p><p id="parent-withdraw-error" role="alert"></p></div><div class="modal-actions"><button class="button secondary" type="button" id="parent-withdraw-cancel">${editable && reviewOpen ? '取消' : '关闭'}</button><button class="button primary" type="button" id="parent-withdraw-submit">${editable && reviewOpen ? '确认撤回' : '联系学校'}</button></div></div></div>`)
  const layer=$('#parent-withdraw-layer'),cancel=$('#parent-withdraw-cancel'),submit=$('#parent-withdraw-submit')
  let busy=false,contactSchool=!editable || !reviewOpen
  const close=()=>{if(!busy){layer.remove();if(previousFocus?.isConnected)previousFocus.focus()}}
  cancel.onclick=close
  layer.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close()}
    if(event.key==='Tab'){event.preventDefault();(document.activeElement===cancel && !submit.disabled ? submit : cancel).focus()}
  })
  cancel.focus()
  submit.onclick=async()=>{
    if(busy) return
    if(contactSchool){close();S.page='messages';render();return}
    busy=true;cancel.disabled=true;submit.disabled=true;submit.textContent='撤回中…'
    try {
      const result=isProductionConnected ? await withdrawParentRequest(kind,id) : {withdrawn:true}
      if(!result.withdrawn){
        contactSchool=true
        $('#parent-withdraw-heading').textContent='请联系学校撤回'
        $('#parent-withdraw-description').textContent=result.message || '学校已完成审核，请联系学校撤回申请。'
        submit.textContent='联系学校';cancel.textContent='关闭'
        return
      }
      request.status='withdrawn'
      if(!isProductionConnected) recordDemoRequestEvent(kind,request,'withdrawn')
      if(kind==='course') request.paymentOpen=false
      if(isProductionConnected) {try{await refreshRemoteData()}catch{toast('申请已撤回，请刷新查看最新状态')}}
      layer.remove();render();toast('申请已撤回，历史记录已保留')
    } catch(error) {
      $('#parent-withdraw-error').textContent=errorLabel(error.message || '撤回失败，请重试')
      submit.textContent='重试撤回'
    } finally {busy=false;cancel.disabled=false;submit.disabled=false}
  }
}

function adminCourseChangeModal(studentId,applicationId='') {
  const student=S.students.find(item=>item.id===studentId),app=S.applications.find(item=>item.id===applicationId)
  const termId=app?.termId || (S.termFilter!=='all' ? S.termFilter : activeTerm()?.id)
  return `<div class="modal-layer" id="modal"><div class="modal"><div class="modal-head"><h2>${app?'更换课程':'添加课程'} · ${escapeHtml(student?.name)}</h2><button class="icon-button" data-close>×</button></div><form class="modal-content auth-form" id="admin-course-change-form" data-student="${studentId}" data-application="${applicationId}" data-request="${crypto.randomUUID()}"><p>学生年级：${escapeHtml(gradeLabel(student?.grade))}${app?`<br>原课程：${escapeHtml(app.courseIds.map(id=>courseDisplayTitle(courseById(id))).join('、'))}`:''}</p><label>学期<select id="admin-course-change-term" ${app?'disabled':''}>${S.terms.filter(term=>['active','draft'].includes(term.status) || term.id===termId).map(term=>`<option value="${term.id}" ${term.id===termId?'selected':''}>${escapeHtml(term.name)}</option>`).join('')}</select></label><label>新课程<select id="admin-course-change-course" required></select></label><p id="admin-course-change-grade" class="course-readonly-notice" hidden></p><label id="admin-course-change-override-row" class="check-row" hidden><input id="admin-course-change-override" type="checkbox"><span>确认跨年级安排此课程</span></label><div id="admin-course-change-fees"></div><label>调整原因<textarea id="admin-course-change-reason" required maxlength="1000" placeholder="填写特殊安排或换课原因"></textarea></label><p class="tiny">新课程将标记为已通过，缴费后再确认入班。${app?'原课程会退课或撤回，其历史保留。':''}课程公开内容、单价及已有账单不会自动修改；如需调费，请另外编辑账单。学生仍需完成本学期资料确认。</p><p id="admin-course-change-error" role="alert"></p><div class="modal-actions"><button class="button secondary" type="button" data-close>取消</button><button class="button primary" type="submit">确认${app?'换课':'添加'}</button></div></form></div></div>`
}

function updateAdminCourseChangeOptions() {
  const form=$('#admin-course-change-form');if(!form)return
  const app=S.applications.find(item=>item.id===form.dataset.application),termId=$('#admin-course-change-term').value
  const assigned=new Set(S.applications.filter(item=>item.studentId===form.dataset.student && item.termId===termId && !item.supersededAt && !['withdrawn','declined'].includes(item.status)).flatMap(item=>item.courseIds))
  const options=courses.filter(course=>course.termId===termId && !isCamp(course) && !courseIsDeleted(course) && courseStatus(course)==='open' && !app?.courseIds.includes(course.id)).sort(createCourseComparator(courses,{sort:'default',titleOf:courseDisplayTitle,gradesOf:course=>course.eligibleGrades || []}))
  $('#admin-course-change-course').innerHTML='<option value="">请选择课程</option>'+options.map(course=>`<option value="${course.id}" ${assigned.has(course.id)?'disabled':''}>${escapeHtml(courseDisplayTitle(course))} · ${escapeHtml((course.eligibleGrades || []).map(gradeLabel).join(' / ') || '不限年级')}${assigned.has(course.id)?'（已申请或已加入）':''}</option>`).join('')
  updateAdminCourseChangeGrade()
}

function updateAdminCourseChangeGrade() {
  const student=S.students.find(item=>item.id===$('#admin-course-change-form')?.dataset.student),course=courseById($('#admin-course-change-course')?.value)
  $('#admin-course-change-fees').innerHTML=courseFeeCheckboxes(course,'admin-fee')
  const mismatch=Boolean(course?.eligibleGrades?.length && !course.eligibleGrades.includes(student?.grade))
  const notice=$('#admin-course-change-grade'),row=$('#admin-course-change-override-row'),check=$('#admin-course-change-override')
  notice.hidden=!mismatch;row.hidden=!mismatch;check.checked=false;check.required=mismatch
  notice.textContent=mismatch?'学生年级不在此课程适用范围内。管理员可确认后跨年级安排；不会修改该课程的适用年级。':''
}

function bindAdminCourseChanges() {
  const open=(studentId,applicationId='')=>{
    if(S.role!=='admin'||isDeletedChild(studentId))return
    $('#modal')?.remove();document.body.insertAdjacentHTML('beforeend',adminCourseChangeModal(studentId,applicationId));modalBind();updateAdminCourseChangeOptions()
  }
  $$('[data-admin-course-add]').forEach(button=>button.onclick=()=>open(button.dataset.adminCourseAdd))
  $$('[data-admin-course-change]').forEach(button=>button.onclick=()=>{const app=S.applications.find(item=>item.id===button.dataset.adminCourseChange);if(app)open(app.studentId,app.id)})
  const form=$('#admin-course-change-form');if(!form||form.dataset.bound)return;form.dataset.bound='true'
  $('#admin-course-change-term').onchange=updateAdminCourseChangeOptions
  $('#admin-course-change-course').onchange=updateAdminCourseChangeGrade
  form.onsubmit=handleAdminCourseChange
}

async function handleAdminCourseChange(event) {
  event.preventDefault();if(S.role!=='admin')return
  const form=event.currentTarget,submit=form.querySelector('[type=submit]')
  if(submit.disabled)return
  const student=S.students.find(item=>item.id===form.dataset.student),course=courseById($('#admin-course-change-course').value),app=S.applications.find(item=>item.id===form.dataset.application)
  const reason=$('#admin-course-change-reason').value.trim(),override=$('#admin-course-change-override').checked,feeSelection=readCourseFeeCheckboxes(course,'admin-fee')
  submit.disabled=true
  try {
    if(!student || !course || !reason)throw new Error('请选择课程并填写调整原因')
    const mismatch=Boolean(course.eligibleGrades?.length && !course.eligibleGrades.includes(student.grade))
    if(mismatch && !override)throw new Error('请确认跨年级安排')
    if(isProductionConnected) {
      await changeStudentCourseAsAdmin({studentId:student.id,courseId:course.id,requestId:form.dataset.request,reason,replaceApplicationId:app?.id,expectedUpdatedAt:app?.updatedAt,allowGradeOverride:override,...feeSelection})
      await refreshRemoteData()
    } else {
      if(courseIsDeleted(course)||courseStatus(course)!=='open'||student.deletedAt)throw new Error('学生或课程状态已变更，请重新打开')
      if(studentNeedsTermReview(student,S.terms.find(term=>term.id===course.termId)))throw new Error('请先核对并保存学生的本学期资料，再安排课程')
      if(S.applications.some(item=>item.studentId===student.id && item.termId===course.termId && item.courseIds.includes(course.id) && !item.supersededAt && !['withdrawn','declined'].includes(item.status)))throw new Error('学生已申请或已加入此课程')
      const occupied=new Set([...S.applications.filter(item=>item.termId===course.termId && item.courseIds.includes(course.id) && !item.supersededAt && ['accepted','payment_open','invoiced','paid','enrolled'].includes(item.status)).map(item=>item.studentId),...S.enrollments.filter(item=>item.courseId===course.id && item.status==='active').map(item=>item.studentId)])
      if(occupied.size>=(course.capacity ?? 12))throw new Error('课程名额已满，请先调整容量或安排候补')
      const now=new Date().toISOString()
      S.applications.filter(item=>item.studentId===student.id && item.termId===course.termId && item.courseIds.includes(course.id) && !item.supersededAt && ['withdrawn','declined'].includes(item.status)).forEach(item=>{item.supersededAt=now})
      if(app) {
        const dropped=['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status)
        app.status='withdrawn';app.updatedAt=now;app.paymentOpen=false;if(dropped)app.droppedAt=now
        S.enrollments.filter(item=>item.applicationId===app.id && item.status==='active').forEach(item=>{item.status='cancelled';item.droppedAt=now})
        S.enrolled=S.enrolled.filter(id=>!app.courseIds.includes(id) || S.enrollments.some(item=>item.courseId===id && item.status==='active'))
        recordDemoRequestEvent('course',app,dropped?'course_dropped':'withdrawn')
      }
      const fresh={id:crypto.randomUUID(),parentId:student.parentId,studentId:student.id,student:student.name,grade:student.grade,termId:course.termId,courseIds:[course.id],status:'accepted',...feeSelection,adminNotes:'管理员手动安排：'+reason,notes:'',decidedAt:now,updatedAt:now,createdAt:now,paymentOpen:false}
      S.applications.unshift(fresh);recordDemoRequestEvent('course',fresh,'submitted')
    }
    $('#modal')?.remove();render();toast('课程已安排并通过，后续按缴费流程确认入班；已有账单未修改')
  }catch(error){$('#admin-course-change-error').textContent=error.message || '课程调整失败，请重试';submit.disabled=false}
}

function openCourseDrop(applicationId) {
  const app=S.applications.find(item=>item.id===applicationId)
  if(S.role!=='admin' || !app || app.droppedAt || app.supersededAt || !['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status)) return
  if($('#course-drop-layer')) return
  const titles=app.courseIds.map(id=>courseDisplayTitle(courseById(id))).filter(Boolean).join('、')
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="course-drop-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="course-drop-heading"><div class="modal-head"><h2 id="course-drop-heading">确认退课？</h2></div><div class="modal-content"><p>学生：<strong>${escapeHtml(app.student)}</strong></p><p>课程：<strong>${escapeHtml(titles)}</strong></p><p>退课后取消该学生的课程名额，并从正式名单及教师端名单中移除。申请、报名和账单历史会保留，已有账单和付款不会自动退款或调整。</p><p id="course-drop-error" role="alert"></p></div><div class="modal-actions"><button class="button secondary" id="course-drop-back">保留课程</button><button class="button danger" id="course-drop-confirm">确认退课</button></div></div></div>`)
  $('#course-drop-back').onclick=()=>$('#course-drop-layer')?.remove()
  $('#course-drop-confirm').onclick=async()=>{
    const confirm=$('#course-drop-confirm'),back=$('#course-drop-back')
    confirm.disabled=true;back.disabled=true
    try {
      if(isProductionConnected){await dropCourseApplication(app.id);await refreshRemoteData()}
      else {
        app.status='withdrawn';app.droppedAt=new Date().toISOString();app.paymentOpen=false
        S.enrollments.filter(item=>(item.applicationId===app.id || (item.studentId===app.studentId && item.termId===app.termId && app.courseIds.includes(item.courseId))) && item.status==='active').forEach(item=>{item.status='cancelled';item.droppedAt=app.droppedAt})
        S.enrolled=S.enrolled.filter(id=>!app.courseIds.includes(id) || S.enrollments.some(item=>item.courseId===id && item.status==='active'))
        recordDemoRequestEvent('course',app,'course_dropped')
      }
      $('#course-drop-layer')?.remove();render();toast('已办理退课，历史记录已保留')
    } catch(error){$('#course-drop-error').textContent=error.message || '退课失败，请重试';confirm.disabled=false;back.disabled=false}
  }
}

async function updateApplication(payload) {
  const parts = payload.split(':')
  let [id, action, paymentPlan] = parts
  const app = S.applications.find((item) => item.id === id)
  if (!app || S.role!=='admin' || app.supersededAt || app.droppedAt) return
  if(['accept','waitlist','decline'].includes(action) && !['submitted','under_review','waitlisted'].includes(app.status)) return
  if(['confirm','finalize'].includes(action) && !['accepted','payment_open','invoiced','paid','enrolled'].includes(app.status)) return
  if (S.role !== 'admin' && applicationHasDeletedCourse(app)) return toast('相关课程已删除，当前仅可查看历史记录')
  if (action==='finalize' && app.courseIds.some((courseId) => courseIsDeleted(courseById(courseId)))) return toast('申请包含已删除课程，请先处理该申请')
  const statusByAction = {
    accept: 'accepted',
    waitlist: 'waitlisted',
    decline: 'declined',
    confirm: app.status,
    finalize: 'enrolled'
  }
  const nextStatus = statusByAction[action]
  if (!nextStatus) return

  if (action === 'confirm') {
    const invoice = invoiceForApplication(app)
    if (!invoice) return toast('请先生成 invoice')
    document.body.insertAdjacentHTML('beforeend', paymentConfirmModal(invoice))
    modalBind()
    return
  }

  if (isProductionConnected) {
    try {
      if (action === 'confirm') {
        await confirmManualPaymentForApplication({ applicationId: id, provider: config.paymentMode === 'stripe' ? 'stripe' : 'zelle' })
      } else if (action === 'finalize') {
        await finalizeEnrollmentForApplication({ applicationId: id })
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

  if (action === 'accept') {
    app.status = 'accepted'
    app.notes = '申请已通过。学校公开并指定付款账单后即可付款。'
  }
  if (action === 'waitlist') {
    app.status = 'waitlisted'
    app.notes = '进入候补名单，暂不开放付款。'
  }
  if (action === 'decline') {
    app.status = 'declined'
    app.notes = '本期暂不匹配，未开放付款。'
  }
  if(['accept','waitlist','decline'].includes(action)) app.decidedAt=new Date().toISOString()
  if (action === 'finalize') {
    if (!invoicePaidForApplication(app)) {
      toast('账单 尚未付清，不能确认入班')
      return
    }
    app.status = 'enrolled'
    app.courseIds.forEach((courseId) => {
      if (!S.enrolled.includes(courseId)) S.enrolled.push(courseId)
      const course = courseById(courseId)
      if (!S.enrollments.some((enrollment) => enrollment.applicationId === app.id && enrollment.courseId === courseId)) {
        S.enrollments.push({
          id: `enr-${Math.floor(Math.random() * 9000 + 1000)}`,
          applicationId: app.id,
          studentId: app.studentId,
          student: app.student,
          grade: app.grade,
          courseId,
          termId: app.termId,
          courseTitle: courseDisplayTitle(course),
          teacherName: course?.teacher || 'TBD',
          school: S.students.find((student) => student.id === app.studentId)?.school || '',
          allergies: S.students.find((student) => student.id === app.studentId)?.allergies || '无',
          status: 'active'
        })
      }
    })
    app.notes = '学校已确认入班，报名完成。'
  }

  render()
  toast('申请状态已更新')
}

async function resolveTrialDecision(button) {
  const app=S.applications.find(app=>app.id===button.dataset.trialApplication),decision=button.dataset.trialDecision
  if(button.disabled || S.role!=='parent' || !app || !canEditChild(app.studentId) || isDeletedChild(app.studentId) || applicationHasDeletedCourse(app))return
  if(decision==='register' && !trialRegistrationAvailable(app,S.terms.find(t=>t.id===app.termId)))return toast('学期开始满两周后可确认注册')
  if(!window.confirm(decision==='register'?'确认注册这门课程？确认后会转为正式申请，仍需学校重新审核，通过后再安排账单。':'确认退出这门课程的试课？申请和操作记录会保留。'))return
  button.disabled=true
  try {
    if(isProductionConnected){await resolveParentTrialApplication(app,decision);await refreshRemoteData()}
    else {
      app.status=decision==='register'?'submitted':'withdrawn';app.updatedAt=new Date().toISOString()
      if(decision==='register'){app.trialConfirmedAt=app.updatedAt;app.trialConfirmedBy=S.user?.id;app.decidedAt=null}
      recordDemoRequestEvent('course',app,decision==='register'?'trial_registered':'withdrawn')
    }
    render();toast(decision==='register'?'已确认注册，等待学校审核':'已退出试课')
  }catch(error){toast(error.message || '暂时无法处理试课申请');button.disabled=false}
}

async function savePrivateStudentNote(button) {
  if(S.role!=='admin') return
  const student=S.students.find(item=>item.id===button.dataset.saveStudentAdminNote)
  const input=$(`[data-student-admin-note="${student?.id}"]`)
  if(!student || !input || button.disabled) return
  const notes=input.value.trim()
  button.disabled=true
  try {
    if(isProductionConnected) await saveStudentAdminNotes(student.id,notes)
    student.adminNotes=notes
    if(!isProductionConnected) saveDemoState()
    toast('管理员专用备注已保存')
  } catch(error) {toast(error.message || '管理员备注保存失败')}
  finally {button.disabled=false}
}

async function saveAdminNote(applicationId) {
  const app = S.applications.find((item) => item.id === applicationId)
  const input = $(`[data-admin-note="${applicationId}"]`)
  if (!app || !input) return
  const adminNotes = input.value.trim()
  if (isProductionConnected) {
    try {
      await updateApplicationAdminNotes({ applicationId, adminNotes })
      await refreshRemoteData()
      render()
      toast('学校备注 已保存')
    } catch (error) {
      toast(error.message || '学校备注 保存失败')
    }
    return
  }
  app.adminNotes = adminNotes
  saveDemoState()
  render()
  toast('学校备注 已保存')
}

function openTransportSeatCancellation(requestId) {
  const request=S.transportRequests.find(item=>item.id===requestId)
  if(S.role!=='admin' || !request || !['approved','active'].includes(request.status) || request.supersededAt || isDeletedChild(request.studentId)) return
  if($('#transport-cancel-layer')) return
  document.body.insertAdjacentHTML('beforeend',`<div class="modal-layer" id="transport-cancel-layer"><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="transport-cancel-heading"><div class="modal-head"><h2 id="transport-cancel-heading">确认取消校车座位？</h2></div><div class="modal-content"><p>${escapeHtml(request.student)} · ${escapeHtml(request.schoolName)}</p><p>取消后将不再保留此孩子的校车座位。原申请、账单和付款记录会保留；如需退款，请另行处理。</p><p id="transport-cancel-error" role="alert"></p></div><div class="modal-actions"><button class="button secondary" id="transport-cancel-back">保留座位</button><button class="button danger" id="transport-cancel-confirm">确认取消座位</button></div></div></div>`)
  $('#transport-cancel-back').onclick=()=>$('#transport-cancel-layer')?.remove()
  $('#transport-cancel-confirm').onclick=async()=>{
    const confirm=$('#transport-cancel-confirm'),back=$('#transport-cancel-back')
    confirm.disabled=true;back.disabled=true
    try {
      if(isProductionConnected){await cancelTransportSeat(request.id);await refreshRemoteData()}
      else {const invoice=transportInvoiceForRequest(request);request.cancelledAfterPayment=Boolean(invoice && ((invoice.paid || 0)>0 || invoice.status==='paid'));request.status='cancelled';request.cancelledAt=new Date().toISOString();recordDemoRequestEvent('transport',request,'seat_cancelled')}
      $('#transport-cancel-layer')?.remove();render();toast('校车座位已取消，历史记录已保留')
    } catch(error){$('#transport-cancel-error').textContent=error.message || '取消失败，请重试';confirm.disabled=false;back.disabled=false}
  }
}

async function updateTransportRequest(payload) {
  const [id, status] = payload.split(':')
  const request = S.transportRequests.find((item) => item.id === id)
  if (S.role!=='admin' || !request || isDeletedChild(request.studentId) || request.supersededAt) return
  if(!(['pending','waitlisted'].includes(request.status) && ['approved','declined','waitlisted'].includes(status)) && !(request.status==='approved' && status==='active')) return

  if (isProductionConnected) {
    try {
      await updateTransportRequestStatus({ requestId: id, status })
      await refreshRemoteData()
      render()
      toast('校车申请状态已更新')
    } catch (error) {
      toast(error.message || '校车申请更新失败')
    }
    return
  }

  request.waitlistedAt=status==='waitlisted' ? request.waitlistedAt || new Date().toISOString() : null
  request.status = status
  render()
  toast('校车申请状态已更新')
}

window.addEventListener('storage', (event) => {
  if (isProductionConnected || event.key !== demoStorageKey || !event.newValue) return
  try {
    applyDemoSnapshot(JSON.parse(event.newValue))
    render()
  } catch {
    toast('本地演示 数据同步失败，请刷新页面')
  }
})

let remoteRefreshInFlight = false
async function refreshRemoteDataInPlace() {
  if (!isProductionConnected || !S.user || remoteRefreshInFlight) return
  if ($('#modal') || $('#student-delete-layer') || S.homeworkPublishing || $('#homework-form')?.dataset.dirty === 'true' || document.activeElement?.matches?.('input, textarea, select')) return
  if ($('#parent-emergency-form')?.dataset.dirty === 'true') return
  remoteRefreshInFlight = true
  try {
    await refreshRemoteData()
    render()
  } catch {
    toast('最新数据同步失败，请刷新页面')
  } finally {
    remoteRefreshInFlight = false
  }
}

window.addEventListener('focus', refreshRemoteDataInPlace)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshRemoteDataInPlace()
})

async function init() {
  const authCallback=new URLSearchParams(location.hash.slice(1))
  const callbackError=authCallback.get('error_description') || new URLSearchParams(location.search).get('error_description')
  if (!isProductionConnected) {
    loadDemoState()
    applyLocalRouteOverride({ includePage: true })
    S.loading = false
    render()
    return
  }

  try {
    S.qaRegistrationReady=await registrationEmailReady()
    try {S.registrationSettings.open=await registrationIsOpen();S.registrationError=''}
    catch(error){S.registrationSettings.open=null;S.registrationError=error.message}
    const { user } = await getAuthState()
    S.user = user
    if (user) {
      const profile = await ensureCurrentUserProfile(user)
      applyPortalIdentity(profile)
      await refreshRemoteData()
      applyLocalRouteOverride({ includePage: true })
      if (S.role === 'parent' && parentProfileNeedsCompletion(ownParentProfile())) S.page = 'parent-profile'
    }
    if(callbackError)toast(callbackError.includes('注册暂未开放')?registrationClosedMessage:errorLabel(callbackError))
  } catch (error) {
    toast(error.message || 'Supabase 连接失败')
  } finally {
    S.loading = false
    render()
  }
}

init()

function courseFeeCheckboxes(course,prefix) {
  return courseFees(course).map(fee=>`<label class="check-row"><input id="${prefix}-${fee.key}" type="checkbox" ${fee.required?'checked disabled':''}><div><strong>${fee.label} · ${usd(fee.amount)}</strong><span>${fee.required?'必须购买，报名时一并计费':'可选购买，勾选后计入账单'}</span></div></label>`).join('')
}
function readFeeSelection(record) {
  return Object.fromEntries(courseFeeTypes.map(({key})=>{const field='include'+key[0].toUpperCase()+key.slice(1)+'Fee';return [field,record[field]===true]}))
}
function readCourseFeeCheckboxes(course,prefix) {
  const selected=selectedCourseFees(course,Object.fromEntries(courseFeeTypes.map(({key})=>[key,$('#'+prefix+'-'+key)?.checked===true])))
  return Object.fromEntries(courseFeeTypes.map(({key})=>['include'+key[0].toUpperCase()+key.slice(1)+'Fee',selected[key]]))
}
