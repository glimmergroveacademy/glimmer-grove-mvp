import { createClient } from '@supabase/supabase-js'

export function billingClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key || !secret) throw new Error('Payment server is not configured')
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  return { auth: createClient(url, key, options), db: createClient(url, secret, options) }
}

export async function authenticatedUser(request, auth) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return null
  const { data, error } = await auth.auth.getUser(token)
  return error ? null : data.user
}

export function invoiceAmountDue(invoice, userId, applicationStatus) {
  if (!invoice || invoice.parent_id !== userId) throw new Error('Invoice unavailable')
  if (!['unpaid', 'partial'].includes(invoice.status)) throw new Error('Invoice is not payable')
  if (invoice.application_id && !['payment_open', 'invoiced', 'paid', 'enrolled'].includes(applicationStatus)) throw new Error('Payment is not open')
  const amount = invoice.total_cents - invoice.paid_cents
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invoice has no amount due')
  return amount
}
