import type { NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/server/supabase'
import { requirePermission, normalizeRole } from '@/lib/rbac'
import { apiError, json } from '@/lib/server/http'
export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, 'manage:users')
    const page = Math.max(1, Math.min(10000, Number(request.nextUrl.searchParams.get('page')) || 1))
    const limit = Math.max(1, Math.min(100, Number(request.nextUrl.searchParams.get('limit')) || 20))
    const database = createServiceClient()
    const { data, error } = await database.auth.admin.listUsers({ page: Math.floor(page), perPage: Math.floor(limit) })
    if (error) throw error
    const ids = data.users.map(user => user.id)
    const { data: profiles, error: profileError } = ids.length
      ? await database.from('profiles').select('id,role').in('id', ids)
      : { data: [], error: null }
    if (profileError) throw profileError
    const roles = new Map((profiles || []).map(profile => [profile.id, normalizeRole(profile.role)]))
    const users = data.users.map(user => ({ id: user.id, email: user.email || '',
      role: roles.get(user.id) || 'user', createdAt: user.created_at, lastSignInAt: user.last_sign_in_at || null }))
    return json({ success: true, users, pagination: { page, limit, hasNextPage: !!data.nextPage, hasPrevPage: page > 1 } })
  } catch (error) { return apiError(error) }
}
