import { OAuth2Client } from 'google-auth-library'
import { randomBytes,createCipheriv,createDecipheriv,hkdfSync,createHash,timingSafeEqual } from 'node:crypto'
import { billingClients,authenticatedUser } from './billing.js'
import { invoiceEmailDraft,invoiceEmailSender } from '../invoiceEmail.js'
import { invoicePdf,invoicePdfVersion } from './invoicePdf.js'
import { invoiceNumberLabel } from '../invoiceNumbers.js'

export const gmailCookie='gg_gmail_oauth'
export const gmailDraftsUrl=`https://mail.google.com/mail/?authuser=${encodeURIComponent(invoiceEmailSender)}#drafts`
export const mailError=(message,status=400)=>Object.assign(new Error(message),{status})
const scopes=['openid','email','https://www.googleapis.com/auth/gmail.compose']

export function gmailConfig(env=process.env) {
  if(!env.GOOGLE_GMAIL_CLIENT_ID || !env.GOOGLE_GMAIL_CLIENT_SECRET || !env.NEXT_PUBLIC_SITE_URL) return null
  const site=new URL(env.NEXT_PUBLIC_SITE_URL)
  if(site.protocol!=='https:' && !(site.protocol==='http:' && ['localhost','127.0.0.1'].includes(site.hostname))) throw mailError('学校网站地址配置无效',503)
  return {clientId:env.GOOGLE_GMAIL_CLIENT_ID,clientSecret:env.GOOGLE_GMAIL_CLIENT_SECRET,site:site.origin,redirectUri:`${site.origin}/api/invoice-email/gmail/callback`,secure:site.protocol==='https:'}
}
export function encryptGmailSecret(text,secret,purpose='refresh-token') {
  const key=Buffer.from(hkdfSync('sha256',secret,'glimmer-grove-gmail-v1',purpose,32)),iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  return Buffer.concat([iv,cipher.update(text,'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
export function decryptGmailSecret(text,secret,purpose='refresh-token') {
  const raw=Buffer.from(text,'base64url'),key=Buffer.from(hkdfSync('sha256',secret,'glimmer-grove-gmail-v1',purpose,32))
  const decipher=createDecipheriv('aes-256-gcm',key,raw.subarray(0,12));decipher.setAuthTag(raw.subarray(-16))
  return Buffer.concat([decipher.update(raw.subarray(12,-16)),decipher.final()]).toString('utf8')
}
export async function requireInvoiceAdmin(request) {
  let clients
  try {clients=billingClients()} catch {throw mailError('账单邮件服务尚未配置，请联系管理员',503)}
  const user=await authenticatedUser(request,clients.auth)
  if(!user) throw mailError('请先登录管理员账号',401)
  await assertAdmin(clients.db,user.id)
  return {db:clients.db,user}
}
export async function assertAdmin(db,userId) {
  const {data,error}=await db.from('profiles').select('role').eq('id',userId).maybeSingle()
  if(error) throw mailError('暂时无法核对管理员权限，请重试',503)
  if(data?.role!=='admin') throw mailError('只有管理员可以管理账单邮件',403)
}
export function oauthClient(config) {return new OAuth2Client(config.clientId,config.clientSecret,config.redirectUri)}
export async function gmailConnection(db) {
  const {data,error}=await db.from('school_gmail_connection').select('*').eq('email',invoiceEmailSender).maybeSingle()
  if(error) throw mailError('Gmail 数据库尚未更新或暂时不可用',503)
  return data
}
export async function startGmailConnection(user,config) {
  const client=oauthClient(config),{codeVerifier,codeChallenge}=await client.generateCodeVerifierAsync()
  const nonce=randomBytes(32).toString('base64url')
  const cookie=encryptGmailSecret(JSON.stringify({nonce,userId:user.id,verifier:codeVerifier,expires:Date.now()+10*60*1000}),config.clientSecret,'oauth-state')
  const url=client.generateAuthUrl({access_type:'offline',prompt:'consent select_account',scope:scopes,login_hint:invoiceEmailSender,state:nonce,code_challenge:codeChallenge,code_challenge_method:'S256'})
  return {url,cookie}
}
export function readGmailState(cookie,state,config) {
  try {
    const payload=JSON.parse(decryptGmailSecret(cookie,config.clientSecret,'oauth-state'))
    const a=Buffer.from(payload.nonce),b=Buffer.from(state || '')
    if(a.length!==b.length || !timingSafeEqual(a,b) || payload.expires<Date.now() || !payload.userId || !payload.verifier) throw new Error('Invalid state')
    return payload
  } catch {throw mailError('Google 授权已过期或与当前浏览器不匹配，请从账单页面重新连接',400)}
}
export async function completeGmailConnection({db,config,state,code}) {
  await assertAdmin(db,state.userId)
  const client=oauthClient(config)
  let tokens,payload
  try {
    ;({tokens}=await client.getToken({code,codeVerifier:state.verifier}))
    const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:config.clientId});payload=ticket.getPayload()
  } catch {throw mailError('Google 授权未完成，请重新连接学校 Gmail',400)}
  if(!payload?.email_verified || payload.email?.toLowerCase()!==invoiceEmailSender) throw mailError(`请使用 ${invoiceEmailSender} 授权，其他账号不会被连接`,403)
  if(!String(tokens.scope || '').split(' ').includes(scopes[2])) throw mailError('未授予 Gmail 草稿权限，请重新连接并勾选授权',403)
  const old=await gmailConnection(db)
  const encrypted=tokens.refresh_token ? encryptGmailSecret(tokens.refresh_token,config.clientSecret) : old?.encrypted_refresh_token
  if(!encrypted) throw mailError('Google 未提供持续授权，请重新连接并允许访问',400)
  const {error}=await db.from('school_gmail_connection').upsert({email:invoiceEmailSender,encrypted_refresh_token:encrypted,connected_by:state.userId,connected_at:new Date().toISOString()})
  if(error) throw mailError('授权信息未能保存，请重新连接',503)
}
export function invoiceMime({draft,pdf,filename,messageId}) {
  const boundary=`gg_${randomBytes(18).toString('hex')}`
  const base64=buffer=>Buffer.from(buffer).toString('base64').match(/.{1,76}/g)?.join('\r\n') || ''
  const subjectParts=[];let part=''
  for(const char of draft.subject){if(Buffer.byteLength(part+char)>30){subjectParts.push(part);part=''}part+=char}
  if(part) subjectParts.push(part)
  const subject=subjectParts.map(text=>`=?UTF-8?B?${Buffer.from(text,'utf8').toString('base64')}?=`).join('\r\n ')
  const safeName=filename.replace(/[^a-zA-Z0-9_.-]/g,'_')
  return [`From: Glimmer Grove Academy <${invoiceEmailSender}>`,`To: ${draft.to}`,`Subject: ${subject}`,`Message-ID: <${messageId}>`,'MIME-Version: 1.0',`Content-Type: multipart/mixed; boundary="${boundary}"`,'',`--${boundary}`,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',base64(draft.body),'',`--${boundary}`,'Content-Type: application/pdf',`Content-Disposition: attachment; filename="${safeName}"`,'Content-Transfer-Encoding: base64','',base64(pdf),'',`--${boundary}--`,''].join('\r\n')
}
export async function loadEmailInvoice(db,invoiceId,versionId=null) {
  if(typeof invoiceId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(invoiceId)) throw mailError('账单编号无效')
  if(versionId!==null && (typeof versionId!=='string' || !/^[0-9a-f-]{36}$/i.test(versionId)))throw mailError('账单版本编号无效')
  if(!versionId){const {data,error}=await db.from('invoices').select('current_version_id').eq('id',invoiceId).maybeSingle();if(error)throw mailError('暂时无法读取账单，请重试',503);versionId=data?.current_version_id || null}
  let query=db.from('invoice_versions').select('document,version_number,created_at').eq('invoice_id',invoiceId).is('deleted_at',null)
  if(versionId)query=query.eq('id',versionId)
  const {data,error}=await query.order('version_number',{ascending:false}).limit(1).maybeSingle()
  if(error) throw mailError('暂时无法读取账单，请重试',503)
  if(!data) throw mailError('找不到这张账单',404)
  if(['draft','void'].includes(data.document.status)) throw mailError('请先生成有效账单，再起草邮件')
  return {...data.document,versionNumber:data.version_number,versionCreatedAt:data.created_at}
}
export async function createInvoiceGmailDraft({db,user,invoice,config,fetcher=fetch,pdfRenderer=invoicePdf,accessToken,requestId=null}) {
  if(requestId!==null && (typeof requestId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId))) throw mailError('邮件草稿请求标识无效')
  let draft
  try {draft=invoiceEmailDraft(invoice)} catch(error){throw mailError(error.message)}
  const fingerprint=createHash('sha256').update(JSON.stringify({template:invoicePdfVersion,invoice,requestId})).digest('hex')
  const messageId=`gg.invoice.${invoice.id}.${fingerprint.slice(0,24)}@mail.gmail.com`
  const key={invoice_id:invoice.id,fingerprint}
  const find=()=>db.from('invoice_gmail_drafts').select('*').match(key).maybeSingle()
  let {data:existing,error:readError}=await find()
  if(readError) throw mailError('Gmail 数据库尚未更新或暂时不可用',503)
  if(existing?.status==='ready') return {created:false,url:gmailDraftsUrl,revision:invoice.revision || 1}
  if(!accessToken) {
    const connection=await gmailConnection(db)
    if(!connection) throw mailError('请先连接学校 Gmail',428)
    try {
      const client=oauthClient(config);client.setCredentials({refresh_token:decryptGmailSecret(connection.encrypted_refresh_token,config.clientSecret)})
      ;({token:accessToken}=await client.getAccessToken())
      if(!accessToken) throw new Error('No token')
    } catch {throw mailError('学校 Gmail 授权已失效，请重新连接',428)}
  }
  const headers={Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}
  if(existing) {
    if(existing.status==='creating' && Date.now()-new Date(existing.created_at).getTime()<120000) throw mailError('邮件草稿正在生成，请稍后重试',409)
    // Recover an uncertain POST by its stable Message-ID; never blindly create
    // another draft after a timeout, which could duplicate a parent's bill.
    let found
    try {
      const response=await fetcher(`https://gmail.googleapis.com/gmail/v1/users/me/drafts?q=${encodeURIComponent(`rfc822msgid:${messageId}`)}`,{headers,signal:AbortSignal.timeout(20000)})
      if(!response.ok) throw new Error('Lookup failed')
      found=(await response.json()).drafts?.[0]
    } catch {throw mailError('暂时无法确认草稿创建结果，请先检查学校 Gmail 草稿箱',409)}
    if(!found) throw mailError('上次创建结果尚未确认，请先检查学校 Gmail 草稿箱，避免重复创建',409)
    const {error}=await db.from('invoice_gmail_drafts').update({status:'ready',draft_id:found.id}).match(key)
    if(error) throw mailError('草稿已在 Gmail 中，网站记录尚未更新，请到草稿箱查看',503)
    return {created:false,url:gmailDraftsUrl,revision:invoice.revision || 1}
  }
  // Finish PDF generation before reserving or calling Google. Local rendering
  // failures therefore leave no stuck reservation and no external draft.
  const pdf=await pdfRenderer(invoice)
  const raw=Buffer.from(invoiceMime({draft,pdf,filename:`Invoice-${invoiceNumberLabel(invoice)}.pdf`,messageId})).toString('base64url')
  const {error:claimError}=await db.from('invoice_gmail_drafts').insert({...key,message_id:messageId,status:'creating',created_by:user.id,invoice_revision:invoice.revision || 1})
  if(claimError) {
    if(claimError.code==='23505') throw mailError('这张账单的草稿正在生成，请稍后重试',409)
    throw mailError('暂时无法保存草稿记录，请重试',503)
  }
  try {
    const response=await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/drafts',{method:'POST',headers,body:JSON.stringify({message:{raw}}),signal:AbortSignal.timeout(20000)})
    if(!response.ok) {
      if(response.status>=400 && response.status<500 && response.status!==408 && response.status!==429) {
        await db.from('invoice_gmail_drafts').delete().match(key)
        throw mailError(response.status===401 || response.status===403 ? 'Gmail 授权不足或已失效，请重新连接学校 Gmail' : 'Gmail 未接受这份草稿，请检查账单后重试',response.status===401 || response.status===403 ? 428 : 400)
      }
      throw new Error('Uncertain Google response')
    }
    const saved=await response.json()
    if(!saved.id) throw new Error('Missing draft id')
    const {error}=await db.from('invoice_gmail_drafts').update({status:'ready',draft_id:saved.id}).match(key)
    if(error) throw new Error('Could not save Google result')
    return {created:true,url:gmailDraftsUrl,revision:invoice.revision || 1}
  } catch(error) {
    if(error.status) throw error
    await db.from('invoice_gmail_drafts').update({status:'uncertain'}).match(key)
    throw mailError('草稿创建结果待确认，请先查看学校 Gmail 草稿箱；再次点击将核对结果，不会重复创建',409)
  }
}
