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

function resetRedirectUrl() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
  return `${siteUrl.replace(/\/$/, '')}/reset-password`
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const cooldownLabel = cooldown >= 60
    ? `${Math.ceil(cooldown / 60)} 分钟后可重发`
    : `${cooldown} 秒后可重发`

  function startCooldown(seconds) {
    setCooldown(seconds)
    const timer = window.setInterval(() => {
      setCooldown((current) => {
        if (current <= 1) {
          window.clearInterval(timer)
          return 0
        }
        return current - 1
      })
    }, 1000)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (cooldown > 0) return
    setLoading(true)
    setStatus('')
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: resetRedirectUrl()
    })
    setLoading(false)
    if (!error) startCooldown(60 * 60)
    setStatus(error ? errorLabel(error.message) : '重置密码邮件已发送，请检查邮箱。')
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
        <h1>找回密码</h1>
        <p>输入你注册时使用的邮箱，我们会发送一封重置密码邮件。</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            邮箱
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <button className="button primary wide" type="submit" disabled={loading || cooldown > 0}>
            {loading ? '发送中...' : cooldown > 0 ? cooldownLabel : '发送重置邮件'}
          </button>
        </form>
        {status ? <p className="tiny">{status}</p> : null}
        <a className="text-button auth-toggle" href="/">返回登录</a>
      </div>
    </div>
  )
}
