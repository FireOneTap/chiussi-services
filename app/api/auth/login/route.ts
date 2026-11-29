import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createAuthClient } from '@/lib/server/supabase'
import { getUserRole, hasPermission } from '@/lib/rbac'
import { checkLoginRateLimit, checkRateLimit } from '@/lib/rateLimit'
import { ApiError, apiError, json, readJson, requireSameOrigin, requestIp } from '@/lib/server/http'
import { setRotationCookies } from '@/lib/tokenRotation'

const LoginSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(1).max(1024) })
export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const rate = await checkLoginRateLimit(requestIp(request))
    if (!rate.success) return json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' }, 429,
      { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetTime - Date.now()) / 1000))) })
    const credentials = LoginSchema.parse(await readJson(request, 4096))
    const accountRate = await checkRateLimit('login-account', credentials.email, 10, 900000)
    if (!accountRate.success) throw new ApiError(429, 'Trop de tentatives. Réessayez dans quelques minutes.')
    const { data, error } = await createAuthClient().auth.signInWithPassword(credentials)
    if (error || !data.user || !data.session) throw new ApiError(401, 'Email ou mot de passe incorrect.')
    const role = await getUserRole(data.user.id)
    if (!hasPermission(role, 'view:admin')) throw new ApiError(403, 'Ce compte ne dispose pas d’un accès à l’administration.')
    return setRotationCookies(json({ success: true, user: { id: data.user.id, email: data.user.email, role } }), {
      accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in,
    })
  } catch (error) { return apiError(error) }
}
