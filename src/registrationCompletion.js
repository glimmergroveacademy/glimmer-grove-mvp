import {parentProfileValues} from './parentProfile.js'

export async function requestParentRegistration(client,{email,fullName,phone,siteUrl}) {
  const values=parentProfileValues(fullName,phone)
  const redirect=new URL('/complete-registration',siteUrl)
  if(!['https:','http:'].includes(redirect.protocol))throw new Error('注册页面地址无效')
  const {error}=await client.auth.signInWithOtp({email,options:{
    shouldCreateUser:true,emailRedirectTo:redirect.toString(),
    data:{full_name:values.fullName,phone:values.phone,role:'parent',registration_flow:'email_first_v1'}
  }})
  if(error)throw error
  return {user:null,session:null}
}

export async function registrationPasswordRequired(client) {
  const {data,error}=await client.rpc('registration_password_required')
  if(error || typeof data!=='boolean')throw new Error('暂时无法确认注册状态，请刷新重试。')
  return data
}

export async function registrationCompletionContext(client) {
  const {data,error}=await client.auth.getUser()
  if(error || !data?.user?.email_confirmed_at)throw new Error('验证链接无效或已过期，请返回注册页面重新获取。')
  return {user:data.user,required:await registrationPasswordRequired(client)}
}

export async function completeParentRegistration(client,{password,confirmation,userId}) {
  if(typeof password!=='string' || password.length<8 || !password.trim())throw new Error('密码至少需要 8 位。')
  if(password!==confirmation)throw new Error('两次输入的密码不一致，请重新确认。')
  const context=await registrationCompletionContext(client)
  if(!userId || context.user.id!==userId)throw new Error('当前账号已变化，请重新打开验证邮件中的链接。')
  if(!context.required)throw new Error('这个账号已设置密码，请返回登录；原有密码不会更改。')
  const {error}=await client.auth.updateUser({password})
  if(error)throw error
}
