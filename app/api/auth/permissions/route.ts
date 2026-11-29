import type { NextRequest } from 'next/server'
import { getAuthenticatedUser, ROLE_PERMISSIONS } from '@/lib/rbac'
import { apiError, json } from '@/lib/server/http'
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return json({ error: 'Authentification requise.' }, 401)
    return json({ permissions: ROLE_PERMISSIONS[user.role], isAdmin: user.role === 'admin', isModerator: ['admin', 'moderator'].includes(user.role) })
  } catch (error) { return apiError(error) }
}
