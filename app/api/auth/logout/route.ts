import type { NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/server/supabase'
import { clearSessionCookies } from '@/lib/tokenRotation'
import { apiError, json, requireSameOrigin } from '@/lib/server/http'
export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const token = request.cookies.get('sb-access-token')?.value
    if (token) {
      // Revoke this session's refresh tokens; never sign out a shared client session.
      const { error } = await createServiceClient().auth.admin.signOut(token, 'local')
      if (error && error.status !== 401 && error.status !== 403 && error.status !== 404) throw error
    }
    return clearSessionCookies(json({ success: true }))
  } catch (error) { return apiError(error) }
}
