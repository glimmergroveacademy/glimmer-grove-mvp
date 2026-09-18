'use client'

import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  )
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setStatus('')
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    })
    setLoading(false)
    setStatus(error ? error.message : '重置密码邮件已发送，请检查邮箱。')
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
        <span className="eyebrow">PASSWORD RESET</span>
        <h1>找回密码</h1>
        <p>输入你注册时使用的邮箱，我们会发送一封重置密码邮件。</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <button className="button primary wide" type="submit" disabled={loading}>
            {loading ? '发送中...' : '发送重置邮件'}
          </button>
        </form>
        {status ? <p className="tiny">{status}</p> : null}
        <a className="text-button auth-toggle" href="/">返回登录</a>
      </div>
    </div>
  )
}
