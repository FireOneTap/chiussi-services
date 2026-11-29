// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ getUser: vi.fn(), profile: vi.fn() }))
vi.mock('@/lib/server/supabase', () => ({
  createAuthClient: () => ({ auth: { getUser: mocks.getUser } }),
  createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }) }),
}))
import { getSessionFromToken } from '@/lib/session'
import { requirePermission } from '@/lib/rbac'
import { GET as getTickets } from '@/app/api/admin/tickets/route'

const userId = 'b73209e0-fcc6-4c31-bd46-90ab939d1edc'
function token(sub = userId, exp = Date.now() / 1000 + 3600) {
  return [Buffer.from('{"alg":"none"}').toString('base64url'), Buffer.from(JSON.stringify({ sub, exp, user_metadata: { role: 'admin' } })).toString('base64url'), 'signature'].join('.')
}
function request(accessToken?: string) {
  return new NextRequest('https://example.com/api/admin/tickets', { headers: accessToken ? { Cookie: 'sb-access-token=' + accessToken } : {} })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId, email: 'test@example.invalid' } }, error: null })
  mocks.profile.mockResolvedValue({ data: { role: 'admin' }, error: null })
})
describe('Verified server authentication and authorization', () => {
  it('rejects a forged token even with plausible unexpired claims', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'invalid signature' } })
    expect(await getSessionFromToken(token())).toBeNull()
    expect(mocks.getUser).toHaveBeenCalled()
  })
  it('rejects expired claims and a mismatched verified subject', async () => {
    expect(await getSessionFromToken(token(userId, 1))).toBeNull()
    expect(await getSessionFromToken(token('other-subject'))).toBeNull()
  })
  it('requires authentication before reading private tickets', async () => {
    expect((await getTickets(request())).status).toBe(401)
    expect(mocks.getUser).not.toHaveBeenCalled()
    expect(mocks.profile).not.toHaveBeenCalled()
  })
  it('denies an ordinary user despite editable metadata claiming admin', async () => {
    mocks.profile.mockResolvedValue({ data: { role: 'user' }, error: null })
    expect((await getTickets(request(token()))).status).toBe(403)
  })
  it('denies a missing profile rather than trusting JWT metadata', async () => {
    mocks.profile.mockResolvedValue({ data: null, error: null })
    await expect(requirePermission(request(token()), 'view:admin')).rejects.toMatchObject({ status: 403 })
  })
  it('fails closed on a role lookup outage', async () => {
    mocks.profile.mockResolvedValue({ data: null, error: { message: 'offline' } })
    await expect(requirePermission(request(token()), 'view:admin')).rejects.toMatchObject({ status: 503 })
  })
  it('allows the server-controlled admin role', async () => {
    expect(await requirePermission(request(token()), 'manage:users')).toMatchObject({ id: userId, role: 'admin' })
  })
})
