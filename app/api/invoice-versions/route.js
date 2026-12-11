import { createClient } from '@supabase/supabase-js'
import { invoicePdf } from '../../../src/server/invoicePdf.js'
import { invoiceNumberLabel } from '../../../src/invoiceNumbers.js'

export const runtime='nodejs'
export const maxDuration=60
export async function POST(request) {
  try {
    const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
    if(!token) return Response.json({error:'请先登录后查看账单'},{status:401})
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if(!url||!key) return Response.json({error:'账单下载服务尚未配置'},{status:503})
    const caller=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${token}`}}})
    const {data:user,error:authError}=await caller.auth.getUser(token)
    if(authError || !user.user) return Response.json({error:'登录已过期，请重新登录'},{status:401})
    const {versionId}=await request.json()
    if(typeof versionId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(versionId)) return Response.json({error:'账单版本编号无效'},{status:400})
    // The caller's database policy checks publication and current child access
    // on every download. Never fall back to the current mutable invoice.
    const {data:version,error}=await caller.from('invoice_versions').select('document,version_number').eq('id',versionId).maybeSingle()
    if(error) return Response.json({error:'暂时无法读取账单版本，请重试'},{status:503})
    if(!version) return Response.json({error:'这个账单版本尚未公开，或你已无权访问'},{status:404})
    const model={...version.document,versionNumber:version.version_number},pdf=await invoicePdf(model),number=invoiceNumberLabel(model).replace(/[^a-zA-Z0-9_.-]/g,'_')
    return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="Invoice-${number}.pdf"`,'Cache-Control':'no-store'}})
  } catch {return Response.json({error:'账单下载失败，请稍后重试'},{status:503})}
}
