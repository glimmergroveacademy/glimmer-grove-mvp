import {completeParentRegistration} from './registrationCompletion.js'

export const schoolInvitationStates={pending:'待邀请',sent:'已发送',activated:'已激活',expired:'已过期',failed:'发送失败'}
export function schoolInvitationPage(records,{query='',state='',page=0,pageSize=10}={}) {
 const text=query.trim().toLowerCase()
 const filtered=records.filter(item=>(!state || item.state===state) && (!text || `${item.email} ${item.full_name || ''}`.toLowerCase().includes(text)))
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),current=Math.max(0,Math.min(page,pages-1))
 return {rows:filtered.slice(current*pageSize,(current+1)*pageSize),page:current,pages,total:filtered.length}
}
export async function schoolInvitationContext(client,{id,token}) {
 if(!/^[0-9a-f-]{36}$/i.test(id || '') || !/^[0-9a-f-]{36}$/i.test(token || ''))throw new Error('请从学校注册邀请邮件中的链接进入。')
 const {data:identity,error:identityError}=await client.auth.getUser()
 if(identityError || !identity?.user?.email_confirmed_at)throw new Error('请从邀请邮件验证邮箱后进入。')
 const {data,error}=await client.rpc('school_parent_invitation_context',{p_id:id,p_token:token})
 if(error)throw new Error(error.message || '邀请链接无效或已过期，请联系学校重新发送。')
 return {...data,userId:identity.user.id}
}
export async function acceptSchoolInvitation(client,{id,token,userId,password,confirmation}) {
 const context=await schoolInvitationContext(client,{id,token})
 if(context.userId!==userId)throw new Error('当前账号已变化，请重新打开邀请邮件。')
 if(context.password_required)await completeParentRegistration(client,{password,confirmation,userId})
 const {error}=await client.rpc('accept_school_parent_registration_invitation',{p_id:id,p_token:token})
 if(error)throw new Error(error.message || '邀请激活失败，请稍后重试。')
}
