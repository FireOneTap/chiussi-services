import 'server-only'
// Profile roles are the single authority. Role changes go through the guarded users API.
export { getUserRole } from '@/lib/rbac'
export type { UserRole } from '@/lib/rbac'
