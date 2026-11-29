import type { NextRequest } from 'next/server'
import { getAuthenticatedUser, ROLE_PERMISSIONS } from '@/lib/rbac'
import { apiError, json } from '@/lib/server/http'

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return json({ error: 'Session expirée.', authenticated: false }, 401)
    const { expiresAt, ...identity } = user
    return json({ authenticated: true, user: identity, expiresAt, permissions: ROLE_PERMISSIONS[user.role] })
  } catch (error) { return apiError(error) }
}
