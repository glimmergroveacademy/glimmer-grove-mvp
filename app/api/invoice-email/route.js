import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import { requireInvoiceAdmin,gmailConfig,gmailConnection,loadEmailInvoice,createInvoiceGmailDraft,mailError } from '../../../src/server/invoiceGmail.js'
import { invoicePdf } from '../../../src/server/invoicePdf.js'
import { invoiceEmailSender } from '../../../src/invoiceEmail.js'
import { invoiceNumberLabel } from '../../../src/invoiceNumbers.js'

export const runtime='nodejs'
export const maxDuration=60
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})

export async function GET(request) {
  try {
    const {db}=await requireInvoiceAdmin(request),config=gmailConfig()
    const connection=config ? await gmailConnection(db) : null
    return json({configured:Boolean(config),connected:Boolean(connection),email:invoiceEmailSender})
  } catch(error){return json({error:error.status ? error.message : '暂时无法读取 Gmail 连接状态'},error.status || 503)}
}
export async function POST(request) {
  try {
    const {db,user}=await requireInvoiceAdmin(request)
    const {invoiceId,action,requestId=null,versionId=null}=await request.json()
    if(action!=='pdf'){const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked}
    const invoice=await loadEmailInvoice(db,invoiceId,versionId)
    if(action==='pdf') {
      const pdf=await invoicePdf(invoice),filename=`Invoice-${invoiceNumberLabel(invoice)}.pdf`.replace(/[^a-zA-Z0-9_.-]/g,'_')
      return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${filename}"`,'Cache-Control':'no-store'}})
    }
    if(action!=='draft') throw mailError('请选择生成草稿或下载 PDF')
    const config=gmailConfig()
    if(!config) throw mailError('请先配置 Google 授权，再连接学校 Gmail',503)
    return json(await createInvoiceGmailDraft({db,user,invoice,config,requestId}))
  } catch(error){return json({error:error.status ? error.message : '账单邮件处理失败，请稍后重试'},error.status || 503)}
}
