export const environmentProjects={
  qa:{database:'jkboexrgrmdrejabbood',vercel:'prj_2y0IN6bLsuRxFuFDfTmudREEYQQC',site:'https://glimmer-grove-qa.vercel.app'},
  production:{database:'vsohkelhkuevrfvfwsfq',vercel:'prj_Rpgl8mPqnsoIx5GHPfGwyGBGRklD',site:'https://glimmer-grove-mvp.vercel.app'}
}
export const isQaEnvironment=(env={})=>env.APP_ENV==='qa'||env.NEXT_PUBLIC_APP_ENV==='qa'
export function localDevelopmentEnvironment(current={},admin=false) {
 return {...current,APP_ENV:'local',NEXT_PUBLIC_APP_ENV:'local',NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_ANON_KEY:'',SUPABASE_SERVICE_ROLE_KEY:'',STRIPE_SECRET_KEY:'',STRIPE_WEBHOOK_SECRET:'',GOOGLE_GMAIL_CLIENT_ID:'',GOOGLE_GMAIL_CLIENT_SECRET:'',NEXT_PUBLIC_PAYMENT_MODE:'demo',PAYMENT_MODE:'demo',NEXT_PUBLIC_DEFAULT_ROLE:admin?'admin':'parent'}
}
export function assertEnvironmentIsolation(env={}) {
  if(!isQaEnvironment(env))return
  const expected=environmentProjects.qa
  if(env.APP_ENV!=='qa'||env.NEXT_PUBLIC_APP_ENV!=='qa')throw Error('QA server and browser environment labels must agree')
  if(env.NEXT_PUBLIC_SUPABASE_URL!==`https://${expected.database}.supabase.co`)throw Error('QA must use its dedicated test database')
  if(!env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY)throw Error('QA database credentials are missing')
  if(env.NEXT_PUBLIC_SITE_URL!==expected.site)throw Error('QA must use its dedicated test website URL')
  if(env.VERCEL_PROJECT_ID && env.VERCEL_PROJECT_ID!==expected.vercel)throw Error('QA cannot deploy to the production Vercel project')
  if(env.STRIPE_SECRET_KEY || env.STRIPE_WEBHOOK_SECRET || env.GOOGLE_GMAIL_CLIENT_SECRET || env.GOOGLE_GMAIL_CLIENT_ID)throw Error('QA must not contain payment or school Gmail credentials')
  if(env.SUPABASE_SERVICE_ROLE_KEY.startsWith('eyJ')) {
    try {const payload=JSON.parse(globalThis.atob(env.SUPABASE_SERVICE_ROLE_KEY.split('.')[1].replaceAll('-','+').replaceAll('_','/')));if(payload.ref!==expected.database)throw Error('Wrong key')}
    catch {throw Error('QA service key does not belong to the QA database')}
  }
}
export function qaExternalActionResponse(env={},action='') {
  if(!isQaEnvironment(env))return null
  if(['teacher-invitation','parent-invitation','school-parent-invitation'].includes(action)) {
    try {assertEnvironmentIsolation(env)} catch {return Response.json({error:'QA 邀请服务配置不正确，请联系管理员。'},{status:503,headers:{'Cache-Control':'no-store'}})}
    return null
  }
  return Response.json({error:'QA 测试环境不发送账单邮件，也不创建真实支付。'},{status:403,headers:{'Cache-Control':'no-store'}})
}
