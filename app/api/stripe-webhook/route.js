import {qaExternalActionResponse} from '../../../src/environmentPolicy.js'
import Stripe from 'stripe'
import { billingClients } from '../../../src/server/billing.js'

export const runtime = 'nodejs'

export async function POST(request) {
  const qaBlocked=qaExternalActionResponse(process.env);if(qaBlocked)return qaBlocked
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) return Response.json({ error: 'Webhook not configured' }, { status: 503 })
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

  const rawBody = await request.text()
  const signature = request.headers.get('stripe-signature')

  let event
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch (error) {
    return new Response(`Webhook error: ${error.message}`, { status: 400 })
  }

  try {
    const { db } = billingClients()
    const session = event.data.object
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type) && session.payment_status === 'paid') {
      if (session.currency !== 'usd' || !session.metadata?.invoiceId) throw new Error('Invalid invoice or currency')
      const { error } = await db.rpc('record_stripe_invoice_payment', {
        p_event_id: event.id, p_session_id: session.id, p_invoice_id: session.metadata.invoiceId, p_amount_cents: session.amount_total
      })
      if (error) throw error
    }
    if (event.type === 'checkout.session.expired' && session.metadata?.invoiceId) {
      const { error } = await db.from('invoices').update({ stripe_checkout_session_id: null }).eq('id', session.metadata.invoiceId).eq('stripe_checkout_session_id', session.id)
      if (error) throw error
    }
  } catch (error) {
    console.error('Webhook processing failed:', error.message)
    return Response.json({ error: 'Payment recording failed; retry required' }, { status: 500 })
  }

  return Response.json({ received: true })
}
