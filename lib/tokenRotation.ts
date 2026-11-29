import 'server-only'
import { NextResponse } from 'next/server'
import { createAuthClient } from '@/lib/server/supabase'

export interface TokenRotationResult { accessToken: string; refreshToken: string; expiresIn: number }
export async function rotateTokens(refreshToken: string): Promise<TokenRotationResult | null> {
  if (!refreshToken || refreshToken.length > 16384) return null
  const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token: refreshToken })
  if (error || !data.session) return null
  return { accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in }
}
export function setRotationCookies(response: NextResponse, tokens: TokenRotationResult) {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/' }
  response.cookies.set('sb-access-token', tokens.accessToken, { ...options, maxAge: tokens.expiresIn })
  response.cookies.set('sb-refresh-token', tokens.refreshToken, { ...options, maxAge: 30 * 86400 })
  return response
}
export function clearSessionCookies(response: NextResponse) {
  response.cookies.set('sb-access-token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 })
  response.cookies.set('sb-refresh-token', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 0 })
  return response
}
