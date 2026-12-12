'use client'

import {useEffect,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
import {schoolInvitationContext,acceptSchoolInvitation} from '../../src/schoolParentInvitations.js'
import {errorLabel} from '../../src/uiLabels.js'

export default function SchoolParentActivatePage() {
 const client=useRef(null),invitation=useRef(null)
 const [context,setContext]=useState(null),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[status,setStatus]=useState('正在验证学校注册邀请…')
 useEffect(()=>{
  let live=true
  async function initialize(){try{
   const query=new URLSearchParams(window.location.search),hash=new URLSearchParams(window.location.hash.slice(1))
   if(query.get('error') || hash.get('error'))throw new Error('邀请链接无效或已过期，请联系学校重新发送。')
   invitation.current={id:query.get('invitation'),token:query.get('token')}
   if(!/^[0-9a-f-]{36}$/i.test(invitation.current.id || '') || !/^[0-9a-f-]{36}$/i.test(invitation.current.token || ''))throw new Error('请从学校注册邀请邮件中的链接进入。')
   client.current ||= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '',process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '')
   const result=await schoolInvitationContext(client.current,invitation.current)
   if(live){setContext(result);setDone(result.accepted);setStatus(result.accepted?'此邀请已完成激活，请使用原有登录方式登录。':'')}
  }catch(error){if(live)setStatus(errorLabel(error.message))}}
  initialize();return()=>{live=false}
 },[])
 async function complete(event){
  event.preventDefault();if(busy || done)return
  setBusy(true);setStatus('')
  try{
   await acceptSchoolInvitation(client.current,{...invitation.current,userId:context.userId,password,confirmation})
   await client.current.auth.signOut({scope:'local'})
   setPassword('');setConfirmation('');setDone(true);setStatus(context.password_required?'账号已激活，请使用邮箱和刚设置的密码登录，再补全本人和学生资料。':'邀请已确认，请使用原有密码或 Google 登录。')
  }catch(error){setStatus(errorLabel(error.message))}finally{setBusy(false)}
 }
 async function login(event){event.preventDefault();if(busy)return;setBusy(true);try{if(client.current)await client.current.auth.signOut({scope:'local'});window.location.assign('/')}catch{setBusy(false);setStatus('暂时无法返回登录，请稍后重试。')}}
 return <div className="auth-shell"><div className="auth-card">
  <div className="brand"><img className="brand-logo" src="/glimmerlogo.png" alt="拾光中文学校 logo"/><div><strong>拾光中文学校</strong><span>Glimmer Grove Academy</span></div></div>
  <span className="eyebrow">学校注册邀请</span><h1>{done?'账号已激活':'完成家长账号注册'}</h1>
  {context?<p>{context.email}</p>:null}
  {context && !done?<><div className="auth-notice"><strong>邮箱已验证</strong><span>{context.password_required?'请设置密码并再次输入确认。学校已导入的资料和报名会保留在您的账号中。':'您已有登录方式，无需重新设置密码。确认后继续使用原密码或 Google 登录。'}</span></div>
   <form className="auth-form" onSubmit={complete}>
    {context.password_required?<><label>设置密码<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><label>确认密码<input type="password" required minLength={8} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} disabled={busy}/></label></>:null}
    <button className="button primary wide" disabled={busy}>{busy?'正在保存…':context.password_required?'设置密码并激活账号':'确认邀请'}</button>
   </form></>:null}
  {status?<p role="status" aria-live="polite">{status}</p>:null}
  <a className="text-button auth-toggle" href="/" onClick={login}>返回登录</a>
 </div></div>
}
