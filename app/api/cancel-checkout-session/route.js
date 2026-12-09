import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import Stripe from 'stripe'
import { billingClients, authenticatedUser, assertInvoiceCoursesActive, sharedInvoiceAccess } from '../../../src/server/billing.js'

export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked
  try {
    const { db, auth } = billingClients()
    const user = await authenticatedUser(request, auth)
    if (!user) return Response.json({ error: '请先登录' }, { status: 401 })
    const { invoiceId } = await request.json()
    const { data: invoice, error } = await db.from('invoices').select('parent_id, application_id, enrollment_id, stripe_checkout_session_id').eq('id', invoiceId).maybeSingle()
    if (error) throw error
    const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).single()
    if (!invoice || (profile?.role !== 'admin' && !await sharedInvoiceAccess(db, invoiceId, user.id))) return Response.json({ error: 'Invoice unavailable' }, { status: 403 })
    if (profile?.role !== 'admin') {
      try { await assertInvoiceCoursesActive(db, invoice) }
      catch (error) { return Response.json({ error: error.message }, { status: 403 }) }
    }
    const id = invoice.stripe_checkout_session_id
    if (!id) return Response.json({ cancelled: true })
    if (id.startsWith('pending:')) return Response.json({ error: '结账正在创建，请稍后重试' }, { status: 409 })
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    let session = await stripe.checkout.sessions.retrieve(id)
    if (session.status === 'complete') return Response.json({ error: '付款已完成，正在确认' }, { status: 409 })
    if (session.status === 'open') session = await stripe.checkout.sessions.expire(id)
    if (session.status !== 'expired') throw new Error('Cannot expire checkout')
    const { error: clearError } = await db.from('invoices').update({ stripe_checkout_session_id: null }).eq('id', invoiceId).eq('stripe_checkout_session_id', id)
    if (clearError) throw clearError
    return Response.json({ cancelled: true })
  } catch (error) {
    console.error('Cancel checkout failed:', error.message)
    return Response.json({ error: '无法取消结账，请稍后重试' }, { status: 500 })
  }
}
