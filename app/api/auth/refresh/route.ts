import type { NextRequest } from 'next/server'
import { rotateTokens, setRotationCookies, clearSessionCookies } from '@/lib/tokenRotation'
import { getSessionFromToken } from '@/lib/session'
import { getUserRole, hasPermission } from '@/lib/rbac'
import { checkRateLimit } from '@/lib/rateLimit'
import { ApiError, apiError, json, requireSameOrigin, requestIp } from '@/lib/server/http'
export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const rate = await checkRateLimit('refresh', requestIp(request), 60, 900000)
    if (!rate.success) throw new ApiError(429, 'Trop de demandes de connexion.')
    const token = request.cookies.get('sb-refresh-token')?.value
    const tokens = token ? await rotateTokens(token) : null
    if (!tokens) return clearSessionCookies(json({ error: 'Reconnectez-vous pour continuer.' }, 401))
    const session = await getSessionFromToken(tokens.accessToken)
    if (!session || !hasPermission(await getUserRole(session.user.id), 'view:admin')) {
      return clearSessionCookies(json({ error: 'Accès administrateur indisponible.' }, 401))
    }
    return setRotationCookies(json({ success: true, expiresIn: tokens.expiresIn }), tokens)
  } catch (error) { return apiError(error) }
}
