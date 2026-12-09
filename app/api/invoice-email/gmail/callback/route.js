import {qaExternalActionResponse} from '../../../../../src/environmentPolicy.js'
import { billingClients } from '../../../../../src/server/billing.js'
import { gmailConfig,gmailCookie,readGmailState,completeGmailConnection } from '../../../../../src/server/invoiceGmail.js'

export const runtime='nodejs'
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char])
export async function GET(request) {
  const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked
  let message='学校 Gmail 已连接，可以返回账单创建邮件草稿。',status=200,site='/'
  try {
    const config=gmailConfig()
    if(!config) throw new Error('Google 授权尚未配置')
    site=`${config.site}/?role=admin&page=billing`
    const params=new URL(request.url).searchParams
    const cookie=request.headers.get('cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(`${gmailCookie}=`))?.slice(gmailCookie.length+1)
    const state=readGmailState(cookie,params.get('state'),config)
    if(params.has('error') || !params.get('code')) throw new Error('你取消了 Google 授权，请返回账单页面重新连接。')
    const {db}=billingClients()
    await completeGmailConnection({db,config,state,code:params.get('code')})
  } catch(error){status=error.status || 400;message=error.status ? error.message : 'Google 授权未完成，请返回账单页面重新连接。'}
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>学校 Gmail 授权</title><body><main><h1>${status===200?'连接成功':'未能连接'}</h1><p>${escape(message)}</p><a href="${escape(site)}">返回账单页面</a></main></body></html>`,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'Set-Cookie':`${gmailCookie}=; HttpOnly; SameSite=Lax; Path=/api/invoice-email; Max-Age=0; Secure`}})
}
