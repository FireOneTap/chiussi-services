import { describe, it, expect, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { hasPermission, hasRole, ROLE_PERMISSIONS } from '@/lib/rbac'

describe('RBAC Module', () => {
  describe('hasRole', () => {
    it('should return true for admin role', () => {
      expect(hasRole('admin', 'admin')).toBe(true)
    })

    it('should return true if user role is in required roles array', () => {
      expect(hasRole('moderator', ['admin', 'moderator'])).toBe(true)
    })

    it('should return false for unauthorized role', () => {
      expect(hasRole('user', 'admin')).toBe(false)
    })

    it('should return false for undefined role', () => {
      expect(hasRole(undefined, 'admin')).toBe(false)
    })
  })

  describe('ROLE_PERMISSIONS', () => {
    it('should define permissions for all roles', () => {
      expect(ROLE_PERMISSIONS.admin).toBeDefined()
      expect(ROLE_PERMISSIONS.moderator).toBeDefined()
      expect(ROLE_PERMISSIONS.user).toBeDefined()
    })

    it('admin should have all permissions', () => {
      const adminPerms = ROLE_PERMISSIONS.admin
      expect(adminPerms).toContain('read:tickets')
      expect(adminPerms).toContain('delete:tickets')
      expect(adminPerms).toContain('manage:users')
    })

    it('user should have limited permissions', () => {
      const userPerms = ROLE_PERMISSIONS.user
      expect(userPerms).not.toContain('read:tickets')
      expect(userPerms).toContain('create:tickets')
      expect(userPerms).not.toContain('delete:tickets')
      expect(userPerms).not.toContain('manage:users')
    })
  })
})
