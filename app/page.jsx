'use client'

import { useEffect } from 'react'

export default function HomePage() {
  useEffect(() => {
    window.GLIMMER_ENV = {
      APP_ENV: process.env.NEXT_PUBLIC_APP_ENV || 'production',
      SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      PAYMENT_MODE: process.env.NEXT_PUBLIC_PAYMENT_MODE || 'demo',
      DEFAULT_ROLE: process.env.NEXT_PUBLIC_DEFAULT_ROLE || 'parent',
      DEFAULT_PAGE: process.env.NEXT_PUBLIC_DEFAULT_PAGE || '',
      ZELLE_RECIPIENT_NAME:
        process.env.NEXT_PUBLIC_ZELLE_RECIPIENT_NAME || 'Glimmer Grove Academy',
      ZELLE_RECIPIENT_EMAIL:
        process.env.NEXT_PUBLIC_ZELLE_RECIPIENT_EMAIL || 'glimmergroveacademy@gmail.com'
    }

    import('../app.js')
  }, [])

  return <div id="root" />
}
