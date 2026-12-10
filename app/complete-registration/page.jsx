'use client'

import {useEffect,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
import {registrationCompletionContext,completeParentRegistration} from '../../src/registrationCompletion.js'
import {errorLabel} from '../../src/uiLabels.js'

export default function CompleteRegistrationPage() {
  const client=useRef(null)
  const userId=useRef(null)
  const [ready,setReady]=useState(false)
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [confirmation,setConfirmation]=useState('')
  const [busy,setBusy]=useState(false)
  const [done,setDone]=useState(false)
  const [status,setStatus]=useState('正在验证邮箱链接…')

  useEffect(()=>{
    let live=true
    async function initialize() {
      try {
        const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        if(!url || !key)throw new Error('请从注册验证邮件中的链接打开此页面。')
        const hash=new URLSearchParams(window.location.hash.slice(1))
        const query=new URLSearchParams(window.location.search)
        if(hash.get('error') || query.get('error'))throw new Error('验证链接无效或已过期，请返回注册页面重新获取。')
        client.current ||= createClient(url,key)
        const context=await registrationCompletionContext(client.current)
        if(!live)return
        userId.current=context.user.id
        setEmail(context.user.email || '')
        if(!context.required) {
          setStatus('这个邮箱已有账号或已经完成注册，请使用原有登录方式。原密码不会更改。')
          return
        }
        setStatus('');setReady(true)
      }catch(error){if(live)setStatus(errorLabel(error.message))}
    }
    initialize()
    return ()=>{live=false}
  },[])

  async function finish(event) {
    event.preventDefault()
    if(busy || !ready || done)return
    setBusy(true);setStatus('')
    try {
      await completeParentRegistration(client.current,{password,confirmation,userId:userId.current})
      setPassword('');setConfirmation('');setDone(true);setReady(false)
      await client.current.auth.signOut({scope:'local'})
      setStatus('注册已完成，请使用邮箱和刚设置的密码登录。')
    }catch(error){setStatus(errorLabel(error.message))}
    finally{setBusy(false)}
  }

  async function returnToLogin(event) {
    event.preventDefault()
    if(busy)return
    setBusy(true)
    try {
      if(client.current) {
        const {error}=await client.current.auth.signOut({scope:'local'})
        if(error)throw error
      }
      window.location.assign('/')
    }catch(error){setStatus(errorLabel(error.message));setBusy(false)}
  }

  return <div className="auth-shell"><div className="auth-card">
    <div className="brand"><img className="brand-logo" src="/glimmerlogo.png" alt="拾光中文学校 logo"/><div><strong>拾光中文学校</strong><span>Glimmer Grove Academy</span></div></div>
    <span className="eyebrow">完成注册</span><h1>{done?'注册完成':'设置登录密码'}</h1>
    {email?<p>{email}</p>:null}
    {ready?<><div className="auth-notice"><strong>邮箱已验证</strong><span>请设置登录密码，并再次输入相同密码确认。</span></div>
      <form className="auth-form" onSubmit={finish}>
        <label>设置密码<input id="registration-password" type="password" required minLength={8} autoComplete="new-password" placeholder="至少 8 位" value={password} onChange={event=>setPassword(event.target.value)} disabled={busy}/></label>
        <label>确认密码<input id="registration-confirmation" type="password" required minLength={8} autoComplete="new-password" placeholder="再次输入相同密码" value={confirmation} onChange={event=>setConfirmation(event.target.value)} disabled={busy}/></label>
        <button className="button primary wide" type="submit" disabled={busy}>{busy?'正在保存…':'设置密码并完成注册'}</button>
      </form></>:null}
    {status?<p role="status" aria-live="polite">{status}</p>:null}
    <a className="text-button auth-toggle" href="/" onClick={returnToLogin} aria-disabled={busy}>返回登录</a>
  </div></div>
}
