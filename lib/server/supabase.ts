import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Each operation gets its own auth state, never a shared mutable session.
function configuration() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (!url) throw new Error('Supabase URL is missing')
  return url
}

const options = {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  global: {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, {
      ...init,
      signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
      cache: 'no-store',
    }),
  },
}

export function createAuthClient() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!key) throw new Error('Supabase public key is missing')
  return createClient(configuration(), key, options)
}

// Call only after authorization or from the validated public intake route.
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!key) throw new Error('Supabase service key is missing')
  return createClient(configuration(), key, options)
}
