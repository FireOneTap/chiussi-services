import 'server-only'
import { jwtDecode } from 'jwt-decode'
import { createAuthClient } from '@/lib/server/supabase'

export interface SessionData {
  user: { id: string; email: string }
  expiresAt: number
}
// getUser verifies with Supabase Auth. Decoding alone is never authentication.
export async function getSessionFromToken(token: string): Promise<SessionData | null> {
  if (!token || token.length > 16384) return null
  const { data, error } = await createAuthClient().auth.getUser(token)
  if (error || !data.user) return null
  try {
    const claims = jwtDecode<{ sub: string; exp: number }>(token)
    if (claims.sub !== data.user.id || !Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) return null
    return { user: { id: data.user.id, email: data.user.email || '' }, expiresAt: claims.exp * 1000 }
  } catch { return null }
}
