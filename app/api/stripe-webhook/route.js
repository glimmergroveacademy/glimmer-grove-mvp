import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'

export async function POST(request) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-08-27.basil'
  })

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

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object
    const invoiceId = session.metadata?.invoiceId
    const paidCents = session.amount_total

    if (invoiceId && paidCents) {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY
      )

      await supabase.from('payments').insert({
        invoice_id: invoiceId,
        provider: 'stripe',
        amount_cents: paidCents,
        reference: session.id
      })

      await supabase
        .from('invoices')
        .update({
          status: 'paid',
          paid_cents: paidCents,
          stripe_checkout_session_id: session.id
        })
        .eq('id', invoiceId)
    }
  }

  return Response.json({ received: true })
}
