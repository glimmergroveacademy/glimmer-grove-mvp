'use client'

import { errorLabel } from '../../src/uiLabels.js'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

export default function TeacherActivationPage() {
  const client = useRef(null)
  const invitation = useRef(null)
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState('')
  const [canKeepLogin, setCanKeepLogin] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('正在验证邀请链接…')

  useEffect(() => {
    let live = true
    async function initialize() {
      try {
        client.current = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '')
        const params = new URLSearchParams(window.location.search)
        invitation.current = { p_teacher_id: params.get('teacher'), p_invitation_id: params.get('invitation') }
        if (!invitation.current.p_teacher_id || !invitation.current.p_invitation_id) throw new Error('邀请链接不完整，请联系管理员重新发送。')
        const { data, error } = await client.current.auth.getUser()
        if (error || !data.user) throw new Error('链接已失效，请联系管理员重新发送邀请，再从新邮件进入。')
        const { data: context, error: contextError } = await client.current.rpc('teacher_invitation_context', invitation.current)
        if (contextError) throw contextError
        if (live) { setEmail(context.email); setCanKeepLogin(context.canKeepLogin); setReady(true); setStatus('') }
      } catch (error) { if (live) setStatus(errorLabel(error.message)) }
    }
    initialize()
    return () => { live = false }
  }, [])

  async function activate(event, keepPassword = false) {
    event?.preventDefault()
    if (busy || !ready) return
    if (!keepPassword && (password.length < 8 || password !== confirmation)) {
      setStatus('密码至少 8 位，两次输入需一致。')
      return
    }
    setBusy(true)
    setStatus('')
    try {
      // Verify the recipient before changing their password. Membership is
      // additive: the existing parent profile and password remain untouched
      // when the user chooses to keep their existing password.
      const { error: validationError } = await client.current.rpc('teacher_invitation_context', invitation.current)
      if (validationError) throw validationError
      if (!keepPassword) {
        const { error: passwordError } = await client.current.auth.updateUser({ password })
        if (passwordError) throw passwordError
      }
      const { error } = await client.current.rpc('accept_teacher_invitation', invitation.current)
      if (error) throw error
      window.location.assign('/')
    } catch (error) { setStatus(errorLabel(error.message) || '激活失败，请稍后重试。'); setBusy(false) }
  }

  return <div className="auth-shell"><div className="auth-card">
    <h1>激活老师身份</h1>
    <p>{email}</p>
    {ready ? <>
      <p>已有家长账号可保留原密码，孩子、报名和账单会继续保留。</p>
      <form className="auth-form" onSubmit={activate}>
        <label>设置密码<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label>确认密码<input type="password" required minLength={8} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
        <button className="button primary wide" disabled={busy}>{busy ? '正在激活…' : '设置密码并激活'}</button>
      </form>
      {canKeepLogin ? <button className="button secondary wide" disabled={busy} onClick={() => activate(null, true)}>保留现有登录方式，激活老师身份</button> : null}
    </> : null}
    {status ? <p role="status">{status}</p> : null}
    <a className="text-button auth-toggle" href="/">返回登录</a>
  </div></div>
}
