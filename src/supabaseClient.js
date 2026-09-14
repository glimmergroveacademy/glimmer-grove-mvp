import { config, isProductionConnected } from './config.js'

let clientPromise

export async function getSupabase() {
  if (!isProductionConnected) return null
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then(({ createClient }) =>
      createClient(config.supabaseUrl, config.supabaseAnonKey)
    )
  }
  return clientPromise
}

export async function loadPortalData() {
  const supabase = await getSupabase()
  if (!supabase) return null

  const [{ data: courses }, { data: students }, { data: invoices }] = await Promise.all([
    supabase.from('courses').select('*').eq('active', true).order('created_at'),
    supabase.from('students').select('*').order('created_at'),
    supabase.from('invoices').select('*, invoice_items(*)').order('created_at', { ascending: false })
  ])

  return { courses: courses || [], students: students || [], invoices: invoices || [] }
}
