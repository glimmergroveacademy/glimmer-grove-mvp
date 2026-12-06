'use client'

import { errorLabel } from '../../src/uiLabels.js'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { parentProfileValues } from '../../src/parentProfile.js'
import { parentPermissionLabel } from '../../src/parentPermissions.js'

export default function ParentJoinPage() {
  const client = useRef(null)
  const [ready, setReady] = useState(false)
  const [existing, setExisting] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('正在验证邀请链接…')
  const [invitations, setInvitations] = useState([])
  const [selectedInvitations, setSelectedInvitations] = useState([])

  useEffect(() => {
    let live = true
    async function initialize() {
      try {
        client.current = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '')
        const { data, error } = await client.current.auth.getUser()
        if (error || !data.user?.email_confirmed_at) throw new Error('链接已失效，请对方重新发送邀请，再从新邮件进入。')
        const { data: invitations, error: invitationError } = await client.current.rpc('my_parent_invitation_records')
        if (invitationError) throw invitationError
        if (!invitations.some(item => item.direction === 'received')) throw new Error('未找到此邮箱的邀请记录，请确认使用了收件邮箱。')
        const { data: profile, error: profileError } = await client.current.from('profiles').select('full_name,phone,parent_profile_completed_at').eq('id', data.user.id).maybeSingle()
        if (profileError) throw profileError
        if (live) {
          setInvitations(invitations.filter(item => item.direction === 'received'))
          setEmail(data.user.email)
          setName(profile?.full_name || data.user.user_metadata?.full_name || '')
          setPhone(profile?.phone || '')
          // Profiles predate this feature; their owners can retain their login.
          setExisting(Boolean(profile))
          setReady(true); setStatus('')
        }
      } catch (error) { if (live) setStatus(errorLabel(error.message)) }
    }
    initialize()
    return () => { live = false }
  }, [])

  async function complete(event) {
    event.preventDefault()
    if (!ready || busy) return
    try {
      const values = parentProfileValues(name, phone)
      if (invitations.some(item => !item.accepted_at) && !selectedInvitations.length) throw new Error('请选择您要接受的共享邀请')
      if (!existing && (password.length < 8 || password !== confirmation)) throw new Error('密码至少 8 位，两次输入需一致。')
      setBusy(true); setStatus('')
      if (!existing) {
        const { error } = await client.current.auth.updateUser({ password })
        if (error) throw error
      }
      const { error } = await client.current.rpc('update_my_parent_profile', { p_full_name: values.fullName, p_phone: values.phone })
      if (error) throw error
      for (const id of selectedInvitations) {
        const { error: acceptanceError } = await client.current.rpc('accept_parent_invitation', { p_id: id })
        if (acceptanceError) throw acceptanceError
      }
      window.location.assign('/')
    } catch (error) { setStatus(errorLabel(error.message) || '保存失败，请稍后重试。'); setBusy(false) }
  }

  return <div className="auth-shell"><div className="auth-card">
    <h1>{existing ? '确认家长资料' : '完成家长注册'}</h1>
    <p>{email}</p>
    <p>请填写您本人的姓名和电话，并确认邀请权限。没有共享孩子的邀请也可接受，以后由邀请者选择分享孩子；双方只显示对方邮箱。</p>
    {ready ? <form className="auth-form" onSubmit={complete}>
      <label>家长姓名（必填）<input required maxLength={200} autoComplete="name" value={name} onChange={event => setName(event.target.value)} /></label>
      <label>电话（必填）<input type="tel" required maxLength={60} autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} /></label>
      <fieldset className="sharing-options"><legend>确认接受共享邀请</legend>{invitations.map(item => <label key={item.id}>
        {!item.accepted_at ? <input type="checkbox" checked={selectedInvitations.includes(item.id)} onChange={event => setSelectedInvitations(current => event.target.checked ? [...current,item.id] : current.filter(id => id !== item.id))} /> : null}
        <span>{item.email} · {parentPermissionLabel(item.permission)} · {item.students?.length ? item.students.map(child => child.name).join('、') : '暂未共享孩子，可稍后设置'}{item.accepted_at ? '（已接受）' : ''}</span>
      </label>)}</fieldset>
      {existing ? <p>您已有账号，继续使用原有登录方式。</p> : <>
        <label>设置密码<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label>确认密码<input type="password" required minLength={8} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
      </>}
      <button className="button primary wide" disabled={busy}>{busy ? '正在保存…' : '保存资料并确认共享'}</button>
    </form> : null}
    {status ? <p role="status">{status}</p> : null}
    <a className="text-button auth-toggle" href="/">返回首页</a>
  </div></div>
}
