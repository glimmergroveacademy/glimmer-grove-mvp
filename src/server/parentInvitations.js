export async function sendParentInvitation({ caller, mailer, email, studentIds = [], permission = 'view', siteUrl }) {
  const redirect = new URL('/parent-join', siteUrl)
  if (!['http:', 'https:'].includes(redirect.protocol)) throw new Error('网站地址配置不正确')
  const { data: invitation, error } = await caller.rpc('reserve_parent_invitation', { p_email: email, p_student_ids: studentIds, p_permission: permission })
  if (error) throw error
  // New accounts verify this email, then complete their own required profile.
  // Existing accounts retain their login. Access is granted only on acceptance.
  const { error: sendError } = await mailer.auth.signInWithOtp({
    email: invitation.email,
    options: { shouldCreateUser: true, emailRedirectTo: redirect.toString() }
  })
  const { error: recordError } = await caller.rpc('finish_parent_invitation', { p_id: invitation.id, p_sent: !sendError })
  if (sendError) throw new Error(`邀请发送失败：${sendError.message}`)
  if (recordError) throw new Error('邮件已发送，但邀请记录更新失败，请稍后刷新检查')
  return { sent: true }
}
