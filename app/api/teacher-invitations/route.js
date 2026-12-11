import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import { createClient } from '@supabase/supabase-js'
import { sendTeacherInvitation } from '../../../src/server/teacherInvitations.js'

export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env,'teacher-invitation');if(qaBlocked)return qaBlocked
  try {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
    if (!token) return Response.json({ error: '请先登录管理员账号' }, { status: 401 })
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (!url || !key || !siteUrl) return Response.json({ error: '邀请邮件服务尚未配置' }, { status: 503 })
    const options = { auth: { persistSession: false, autoRefreshToken: false, flowType: 'implicit' } }
    const caller = createClient(url, key, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data, error } = await caller.auth.getUser(token)
    if (error || !data.user) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 })
    const { data: admin, error: roleError } = await caller.rpc('is_admin')
    if (roleError) throw roleError
    if (!admin) return Response.json({ error: '只有管理员可以发送老师邀请' }, { status: 403 })
    const { teacherId } = await request.json()
    if (typeof teacherId !== 'string' || !/^[0-9a-f-]{36}$/i.test(teacherId)) return Response.json({ error: '老师编号无效' }, { status: 400 })
    const result = await sendTeacherInvitation({ caller, mailer: createClient(url, key, options), teacherId, siteUrl })
    return Response.json(result)
  } catch (error) {
    return Response.json({ error: error.message || '邀请发送失败，请稍后重试' }, { status: 400 })
  }
}
