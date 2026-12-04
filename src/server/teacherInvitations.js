export async function sendTeacherInvitation({ caller, mailer, teacherId, siteUrl }) {
  const base = new URL(siteUrl)
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('网站地址配置不正确')
  const { data: invitation, error } = await caller.rpc('reserve_teacher_invitation', { p_teacher_id: teacherId })
  if (error) throw error
  const redirect = new URL('/teacher-activate', base)
  redirect.searchParams.set('teacher', invitation.id)
  redirect.searchParams.set('invitation', invitation.invitationId)
  // Email OTP sends a fresh activation link for new AND existing accounts. It
  // never overwrites an existing parent's password or primary profile role.
  const { error: sendError } = await mailer.auth.signInWithOtp({
    email: invitation.email,
    options: { shouldCreateUser: true, emailRedirectTo: redirect.toString() }
  })
  const { error: recordError } = await caller.rpc('finish_teacher_invitation', {
    p_teacher_id: invitation.id, p_invitation_id: invitation.invitationId, p_sent: !sendError
  })
  if (sendError) throw new Error(`邀请发送失败：${sendError.message}`)
  if (recordError) throw new Error('邮件已发送，但邀请状态更新失败，请刷新后检查')
  return { sent: true }
}
