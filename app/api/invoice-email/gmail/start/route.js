import {qaExternalActionResponse} from '../../../../../src/environmentPolicy.js'
import { requireInvoiceAdmin,gmailConfig,startGmailConnection,gmailCookie,mailError } from '../../../../../src/server/invoiceGmail.js'

export const runtime='nodejs'
export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked
  try {
    const {user}=await requireInvoiceAdmin(request),config=gmailConfig()
    if(!config) throw mailError('请先配置 Google 授权，再连接学校 Gmail',503)
    const {url,cookie}=await startGmailConnection(user,config)
    return Response.json({url},{headers:{'Cache-Control':'no-store','Set-Cookie':`${gmailCookie}=${cookie}; HttpOnly; SameSite=Lax; Path=/api/invoice-email; Max-Age=600${config.secure?'; Secure':''}`}})
  } catch(error){return Response.json({error:error.status ? error.message : '暂时无法开始 Google 授权'},{status:error.status || 503})}
}
