import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import Stripe from 'stripe'
import { randomUUID } from 'node:crypto'
import { billingClients, authenticatedUser, invoiceAmountDue, assertInvoiceCoursesActive, sharedInvoiceAccess } from '../../../src/server/billing.js'

export const runtime = 'nodejs'

export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe 尚未配置' }, { status: 503 })
  let db, invoiceId, reservation, stripeRequested = false
  try {
    const clients = billingClients()
    db = clients.db
    const user = await authenticatedUser(request, clients.auth)
    if (!user) return Response.json({ error: '请先登录' }, { status: 401 })
    invoiceId = (await request.json()).invoiceId
    if (typeof invoiceId !== 'string') return Response.json({ error: 'Invoice required' }, { status: 400 })
    const { data: invoice, error } = await db.from('invoices').select('*, applications(status,dropped_at)').eq('id', invoiceId).maybeSingle()
    if (error) throw error
    let amount
    try {
      if (!invoice || !await sharedInvoiceAccess(db, invoiceId, user.id)) throw new Error('Invoice unavailable')
      amount = invoiceAmountDue(invoice, user.id, invoice?.applications?.status, true)
      await assertInvoiceCoursesActive(db, invoice)
    }
    catch (validation) { return Response.json({ error: validation.message }, { status: 403 }) }
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
    if (invoice.stripe_checkout_session_id?.startsWith('pending:')) {
      reservation = invoice.stripe_checkout_session_id
    } else if (invoice.stripe_checkout_session_id) {
      const existing = await stripe.checkout.sessions.retrieve(invoice.stripe_checkout_session_id)
      if (existing.status === 'open') return Response.json({ url: existing.url })
      if (existing.status === 'complete') return Response.json({ error: '付款正在确认，请稍后刷新账单' }, { status: 409 })
      const { error: clearError } = await db.from('invoices').update({ stripe_checkout_session_id: null }).eq('id', invoiceId).eq('stripe_checkout_session_id', existing.id)
      if (clearError) throw clearError
    }
    // Reserve this exact balance before contacting Stripe.
    if (!reservation) {
      reservation = `pending:${Math.floor(Date.now() / 1000)}:${randomUUID()}`
      const { data: locked, error: lockError } = await db.from('invoices').update({ stripe_checkout_session_id: reservation })
        .eq('id', invoiceId).eq('total_cents', invoice.total_cents).eq('paid_cents', invoice.paid_cents)
        .eq('status', invoice.status).is('stripe_checkout_session_id', null).select('id').maybeSingle()
      if (lockError) throw lockError
      if (!locked) return Response.json({ error: '账单已更新，请刷新后重试' }, { status: 409 })
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    if (!siteUrl) throw new Error('NEXT_PUBLIC_SITE_URL is required')
    stripeRequested = true
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', payment_method_types: ['card'],
      client_reference_id: invoice.id, expires_at: Number(reservation.split(':')[1]) + 2100,
      line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: amount, product_data: { name: `School invoice ${invoice.invoice_number || invoice.id}` } } }],
      metadata: { invoiceId: invoice.id, parentId: user.id },
      success_url: `${siteUrl.replace(/\/$/, '')}/?payment=success`,
      cancel_url: `${siteUrl.replace(/\/$/, '')}/?payment=cancelled`
    }, { idempotencyKey: reservation })
    const { error: saveError } = await db.from('invoices').update({ stripe_checkout_session_id: session.id }).eq('id', invoiceId).eq('stripe_checkout_session_id', reservation)
    if (saveError) throw saveError
    if (session.status !== 'open') return Response.json({ error: '结账状态已更新，请刷新账单后重试' }, { status: 409 })
    return Response.json({ url: session.url })
  } catch (error) {
    // Retain the idempotency key after uncertain network failures so a retry
    // recovers the same Stripe session instead of creating a second payment.
    if (db && reservation && (!stripeRequested || (error.type === 'StripeInvalidRequestError' && error.code !== 'idempotency_key_in_use'))) {
      await db.from('invoices').update({ stripe_checkout_session_id: null }).eq('id', invoiceId).eq('stripe_checkout_session_id', reservation)
    }
    console.error('Checkout failed:', error.message)
    return Response.json({ error: '无法创建付款页面，请稍后重试或联系学校' }, { status: 500 })
  }
}
