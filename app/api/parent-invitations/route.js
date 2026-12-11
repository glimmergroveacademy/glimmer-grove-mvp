import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import { createClient } from '@supabase/supabase-js'
import { sendParentInvitation } from '../../../src/server/parentInvitations.js'

export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env,'parent-invitation');if(qaBlocked)return qaBlocked
  try {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
    if (!token) return Response.json({ error: '请先登录家长账号' }, { status: 401 })
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (!url || !key || !siteUrl) return Response.json({ error: '邀请邮件服务尚未配置' }, { status: 503 })
    const options = { auth: { persistSession: false, autoRefreshToken: false, flowType: 'implicit' } }
    const caller = createClient(url, key, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data, error } = await caller.auth.getUser(token)
    if (error || !data.user) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 })
    const { email, studentIds = [], permission = 'view' } = await request.json()
    if (typeof email !== 'string' || email.length > 254) return Response.json({ error: '请填写有效的家长邮箱' }, { status: 400 })
    if (!Array.isArray(studentIds) || studentIds.length > 100 || studentIds.some(id => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) return Response.json({ error: '共享孩子的选择无效，请刷新后重试' }, { status: 400 })
    if (!['view','pay','manage'].includes(permission)) return Response.json({ error: '请选择有效的家长权限' }, { status: 400 })
    return Response.json(await sendParentInvitation({ caller, mailer: createClient(url, key, options), email, studentIds, permission, siteUrl }))
  } catch (error) {
    return Response.json({ error: error.message || '邀请发送失败，请稍后重试' }, { status: 400 })
  }
}
