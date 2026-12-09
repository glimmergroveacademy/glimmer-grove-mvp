export const registrationClosedMessage='本学期注册暂未开放，如需报名请联系学校。'

// Reject an unexpected unconfirmed session. Supabase's Confirm Email setting
// remains the authority that prevents password sign-in before verification.
export async function requireConfirmedEmail(auth,result) {
  const user=result.data?.user
  if(result.data?.session && !user?.email_confirmed_at) {
    await auth.signOut()
    throw new Error('请先完成邮箱验证后再登录。')
  }
  return result.data
}
