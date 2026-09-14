import Stripe from 'stripe'

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-08-27.basil' })
  : null

export async function POST(request) {
  const { invoiceId, title, amountCents, applicationStatus } = await request.json()
  if (!invoiceId || !title || !Number.isInteger(amountCents)) {
    return Response.json(
      { error: 'invoiceId, title and amountCents are required' },
      { status: 400 }
    )
  }

  if (
    applicationStatus &&
    !['payment_open', 'invoiced', 'paid', 'enrolled'].includes(applicationStatus)
  ) {
    return Response.json(
      { error: 'Payment is not open for this application' },
      { status: 403 }
    )
  }

  if (process.env.PAYMENT_MODE !== 'stripe') {
    return Response.json({
      mode: 'zelle',
      recipientName: process.env.ZELLE_RECIPIENT_NAME,
      recipientEmail: process.env.ZELLE_RECIPIENT_EMAIL
    })
  }

  if (!stripe) {
    return Response.json({ error: 'Stripe is not configured' }, { status: 500 })
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    `${request.headers.get('x-forwarded-proto') || 'http'}://${request.headers.get('host')}`

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amountCents,
          product_data: { name: title }
        }
      }
    ],
    metadata: { invoiceId },
    success_url: `${siteUrl}/?payment=success&invoice=${encodeURIComponent(invoiceId)}`,
    cancel_url: `${siteUrl}/?payment=cancelled&invoice=${encodeURIComponent(invoiceId)}`
  })

  return Response.json({ mode: 'stripe', url: session.url })
}
