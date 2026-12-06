import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config'

// الأولوية لملف .env (أو GitHub Secrets)، ولو مش موجود يستخدم config.js
const url = import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY

export const isConfigured = !!(url && key && url.startsWith('http'))

export const supabase = createClient(isConfigured ? url : 'http://localhost', isConfigured ? key : 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'majlis-auth' },
})
