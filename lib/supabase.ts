import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

let supabaseClient: any = null

// Don't throw at module import time - initialize lazily when needed
if (supabaseUrl && supabaseAnonKey) {
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey)
} else {
  // Create a dummy client that throws only when actually used
  supabaseClient = {
    from: () => { throw new Error('Supabase not configured: missing environment variables') },
    auth: { 
      admin: { 
        listUsers: () => { throw new Error('Supabase not configured: missing environment variables') } 
      } 
    },
  }
}

export const supabase = supabaseClient