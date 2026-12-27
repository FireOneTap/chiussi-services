import type { NextRequest } from 'next/server'
import { getSessionFromToken } from '@/lib/session'
import { createServiceClient } from '@/lib/server/supabase'
import { ApiError } from '@/lib/server/http'

export type UserRole = 'admin' | 'moderator' | 'user'
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  admin: ['read:tickets', 'create:tickets', 'update:tickets', 'delete:tickets', 'manage:users', 'view:admin', 'manage:appointments', 'manage:clients'],
  moderator: ['read:tickets', 'create:tickets', 'update:tickets', 'view:admin', 'manage:appointments'],
  user: ['create:tickets'],
}
export function normalizeRole(role: unknown): UserRole {
  return role === 'admin' || role === 'moderator' ? role : 'user'
}
export async function getUserRole(userId: string): Promise<UserRole> {
  const { data, error } = await createServiceClient().from('profiles').select('role').eq('id', userId).maybeSingle()
  if (error) throw new ApiError(503, 'Vérification des autorisations indisponible.')
  return normalizeRole(data?.role)
}
export async function getAuthenticatedUser(request: NextRequest) {
  const token = request.cookies.get('sb-access-token')?.value
  if (!token) return null
  const session = await getSessionFromToken(token)
  if (!session) return null
  return { ...session.user, role: await getUserRole(session.user.id), expiresAt: session.expiresAt }
}
export async function requirePermission(request: NextRequest, permission: string) {
  const user = await getAuthenticatedUser(request)
  if (!user) throw new ApiError(401, 'Authentification requise.')
  if (!hasPermission(user.role, permission)) throw new ApiError(403, 'Permission refusée.')
  return user
}
export function hasRole(role: string | undefined, required: UserRole | UserRole[]) {
  return !!role && (Array.isArray(required) ? required : [required]).includes(role as UserRole)
}
export function hasPermission(role: string | undefined, permission: string) {
  return !!role && Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role) && ROLE_PERMISSIONS[role as UserRole].includes(permission)
}
export function isAdmin(role: string | undefined) { return hasRole(role, 'admin') }
export function isModerator(role: string | undefined) { return hasRole(role, ['admin', 'moderator']) }
export function canAccessResource(role: string | undefined, userId: string, resourceUserId: string) {
  return isAdmin(role) || (!!userId && userId === resourceUserId)
}
