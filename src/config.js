export const config = {
  environment: window.GLIMMER_ENV?.APP_ENV || 'production',
  supabaseUrl: window.GLIMMER_ENV?.SUPABASE_URL || '',
  supabaseAnonKey: window.GLIMMER_ENV?.SUPABASE_ANON_KEY || '',
  paymentMode: window.GLIMMER_ENV?.PAYMENT_MODE || 'demo',
  defaultRole: window.GLIMMER_ENV?.DEFAULT_ROLE || 'parent',
  defaultPage: window.GLIMMER_ENV?.DEFAULT_PAGE || '',
  zelleRecipientName: window.GLIMMER_ENV?.ZELLE_RECIPIENT_NAME || 'Glimmer Grove Academy',
  zelleRecipientEmail: window.GLIMMER_ENV?.ZELLE_RECIPIENT_EMAIL || 'glimmergroveacademy@gmail.com',
  schoolPhone: window.GLIMMER_ENV?.SCHOOL_PHONE || '512-200-5002'
}

export const isProductionConnected = Boolean(config.supabaseUrl && config.supabaseAnonKey)
