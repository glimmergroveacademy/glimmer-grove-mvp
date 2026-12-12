import {createClient} from '@supabase/supabase-js'
import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import {sendSchoolParentRegistrationInvitation} from '../../../src/server/schoolParentInvitations.js'

export async function POST(request) {
 const blocked=qaExternalActionResponse(process.env,'school-parent-invitation');if(blocked)return blocked
 const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
 if(!token)return Response.json({error:'请先登录管理员账号'},{status:401})
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,siteUrl=process.env.NEXT_PUBLIC_SITE_URL
 if(!url || !key || !siteUrl)return Response.json({error:'邀请邮件服务尚未配置'},{status:503})
 try {
  const options={auth:{persistSession:false,autoRefreshToken:false,flowType:'implicit'}}
  const caller=createClient(url,key,{...options,global:{headers:{Authorization:`Bearer ${token}`}}})
  const {data,error}=await caller.auth.getUser(token)
  if(error || !data.user?.email_confirmed_at)return Response.json({error:'登录已过期或邮箱尚未验证'},{status:401})
  const {data:admin,error:roleError}=await caller.rpc('is_admin')
  if(roleError || !admin)return Response.json({error:'只有管理员可以发送注册邀请'},{status:403})
  const {invitationId}=await request.json()
  if(typeof invitationId!=='string' || !/^[0-9a-f-]{36}$/i.test(invitationId))return Response.json({error:'邀请编号无效'},{status:400})
  return Response.json(await sendSchoolParentRegistrationInvitation({caller,mailer:createClient(url,key,options),invitationId,siteUrl}))
 }catch(error){return Response.json({error:error.message || '邀请发送失败，请稍后重试'},{status:400})}
}
