export async function sendSchoolParentRegistrationInvitation({caller,mailer,invitationId,siteUrl}) {
 const redirect=new URL('/school-parent-activate',siteUrl)
 if(!['https:','http:'].includes(redirect.protocol))throw new Error('邀请页面地址无效')
 const {data:invitation,error}=await caller.rpc('reserve_school_parent_registration_invitation',{p_id:invitationId})
 if(error)throw error
 redirect.searchParams.set('invitation',invitation.id)
 redirect.searchParams.set('token',invitation.token)
 let sendError
 try {
  const result=await mailer.auth.signInWithOtp({email:invitation.email,options:{shouldCreateUser:true,emailRedirectTo:redirect.toString(),data:{full_name:invitation.full_name || '',phone:invitation.phone || '',registration_flow:'email_first_v1'}}})
  sendError=result.error
 }catch(error){sendError=error}
 const {error:finishError}=await caller.rpc('finish_school_parent_registration_invitation',{p_id:invitation.id,p_reservation_id:invitation.reservation_id,p_sent:!sendError,p_error:sendError?'邀请邮件发送失败，请检查发信配置后重试。':''})
 if(sendError)throw new Error('邀请邮件发送失败，请检查发信配置后重试。')
 if(finishError)throw new Error('邮件已发送，但状态记录失败，请刷新后核对，不要连续重复发送。')
 return {sent:true}
}
