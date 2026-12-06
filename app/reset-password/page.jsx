'use client'

import { errorLabel } from '../../src/uiLabels.js'
import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  )
}

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (password !== confirmPassword) {
      setStatus('两次输入的密码不一致。')
      return
    }
    setLoading(true)
    setStatus('')
    const supabase = getSupabase()
    const { error } = await supabase.auth.updateUser({ password })
    if (!error) await supabase.auth.signOut()
    setLoading(false)
    setStatus(error ? errorLabel(error.message) : '密码已更新，请返回登录。')
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand">
          <img className="brand-logo" src="/glimmerlogo.png" alt="拾光中文学校 logo" />
          <div>
            <strong>拾光中文学校</strong>
            <span>Glimmer Grove Academy</span>
          </div>
        </div>
        <span className="eyebrow">密码重置</span>
        <h1>设置新密码</h1>
        <p>请输入新密码。保存后可以用新密码重新登录。</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            新密码
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={6}
              placeholder="至少 6 位"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label>
            确认新密码
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={6}
              placeholder="再次输入新密码"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
          <button className="button primary wide" type="submit" disabled={loading}>
            {loading ? '保存中...' : '保存新密码'}
          </button>
        </form>
        {status ? <p className="tiny">{status}</p> : null}
        <a className="text-button auth-toggle" href="/">返回登录</a>
      </div>
    </div>
  )
}
