const grades={PreK:'学前班','Pre-K':'学前班',K:'幼儿园',Kindergarten:'幼儿园',Kindergarden:'幼儿园','Grade 1':'一年级','Grade 2':'二年级','Grade 3':'三年级','Grade 4':'四年级','Grade 5':'五年级'}
export const gradeLabel=value=>grades[value] || value || ''
const statuses={open:'开放报名',closed:'已关闭',deleted:'已删除',submitted:'已提交',under_review:'审核中',accepted:'已通过',waitlisted:'候补',declined:'未通过',withdrawn:'已撤回',payment_open:'已开放付款',invoiced:'已生成账单',paid:'已付清',enrolled:'已入班',pending:'待处理',approved:'已批准',active:'进行中',completed:'已完成',draft:'草稿',partial:'部分付款',unpaid:'待付款',void:'已作废',cancelled:'已取消',future:'未开始',archived:'已归档'}
export const statusLabel=value=>statuses[value] || value || ''
export const seatLabel=value=>({carseat:'儿童安全座椅',booster:'增高座椅',no_need:'无需安全座椅'})[value] || value || ''
export const paymentMethodLabel=value=>({manual:'人工确认',quickpay:'Zelle',stripe:'Stripe 银行卡支付',cash:'现金',check:'支票',zelle:'Zelle'})[value] || value || ''
export const seasonLabel=value=>({Spring:'春季',spring:'春季',Summer:'夏季',summer:'夏季',Fall:'秋季',fall:'秋季',Winter:'冬季',winter:'冬季'})[value] || value || ''
const sections={'PARENT INVITATIONS':'家长注册邀请','PARENT PORTAL':'家长服务','MY PROFILE':'我的资料',APPLICATIONS:'申请管理',APPLICATION:'课程申请',CHILDREN:'孩子档案','CHILD PROFILE':'孩子档案',CAMP:'营队',COURSE:'课程',HOMEWORK:'课程作业',MESSAGES:'家校消息',BILLING:'账单与付款',PAYMENT:'付款管理','PAYMENT OPEN':'付款已开放','PAYMENT LOCKED':'付款未开放','ADMIN BILLING':'账单管理',STUDENTS:'学生管理',TEACHERS:'老师管理',TEACHER:'老师管理','TEACHER WORKSPACE':'教师工作台','CLASS ROSTER':'学生名单',TERMS:'学期管理',TERM:'学期管理',TRANSPORT:'校车服务',BACKUP:'数据备份','ADMIN DASHBOARD':'管理总览',PAY:'付款',CARD:'银行卡',LOCK:'未开放',Review:'审核中',Pending:'待处理'}
export const sectionLabel=value=>sections[value] || value
export function errorLabel(value) {
  const text=String(value || '')
  if(!text || /[\u3400-\u9fff]/.test(text)) return text
  const known={'Invalid login credentials':'邮箱或密码不正确。','Email not confirmed':'请先完成邮箱验证后再登录。','Failed to fetch':'网络连接失败，请稍后重试。','Email rate limit exceeded':'邮件发送过于频繁，请稍后再试。','User already registered':'此邮箱已注册，请直接登录或找回密码。','Auth session missing!':'登录已失效，请重新登录。'}
  if(known[text]) return known[text]
  if(/password.*(least|short|length)/i.test(text)) return '密码长度不足，请按页面要求填写。'
  if(/rate limit|too many requests/i.test(text)) return '操作过于频繁，请稍后再试。'
  if(/expired|invalid.*(token|link|otp)/i.test(text)) return '链接已失效，请重新获取后再试。'
  return '操作未完成，请稍后重试；如果问题持续，请联系学校。'
}
