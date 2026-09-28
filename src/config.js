export const config = {
  supabaseUrl: window.GLIMMER_ENV?.SUPABASE_URL || '',
  supabaseAnonKey: window.GLIMMER_ENV?.SUPABASE_ANON_KEY || '',
  paymentMode: window.GLIMMER_ENV?.PAYMENT_MODE || 'demo',
  defaultRole: window.GLIMMER_ENV?.DEFAULT_ROLE || 'parent',
  defaultPage: window.GLIMMER_ENV?.DEFAULT_PAGE || '',
  zelleRecipientName: window.GLIMMER_ENV?.ZELLE_RECIPIENT_NAME || 'Glimmer Grove Academy',
  zelleRecipientEmail: window.GLIMMER_ENV?.ZELLE_RECIPIENT_EMAIL || 'glimmergroveacademy@gmail.com'
}

export const isProductionConnected = Boolean(config.supabaseUrl && config.supabaseAnonKey)
