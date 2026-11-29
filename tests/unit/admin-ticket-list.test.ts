// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), rpc: vi.fn() }))
vi.mock('@/lib/server/supabase', () => ({ createServiceClient: () => ({ rpc: mocks.rpc }) }))
vi.mock('@/lib/rbac', async original => ({ ...(await original<typeof import('@/lib/rbac')>()), requirePermission: mocks.requirePermission }))
import { GET } from '@/app/api/admin/tickets/route'
import { ApiError } from '@/lib/server/http'
import { parseTicketListQuery } from '@/lib/ticketList'
const request = (query = '') => new NextRequest(`https://example.com/api/admin/tickets${query}`)
beforeEach(() => {
  vi.clearAllMocks()
  mocks.requirePermission.mockResolvedValue({ id: 'test', role: 'admin' })
  mocks.rpc.mockResolvedValue({ data: { tickets: [], count: 0, page: 1, limit: 25, hasMore: false,
    stats: { new: 7, open: 9, followUp: 2, completed: 4, trash: 3 } }, error: null })
})
describe('server ticket search and pagination', () => {
  it('checks authentication before querying any data', async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError(401, 'Session expirée.'))
    expect((await GET(request())).status).toBe(401)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('sends literal normalized text and separate filters as typed RPC parameters', async () => {
    const query = new URLSearchParams({ q: ' ÉLODIE Cœur %_ ', status: 'contacté', service: 'Particulier', followUp: '1', sort: 'follow-up', page: '2', limit: '25' })
    expect((await GET(request(`?${query}`))).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_list_tickets', {
      p_query: 'elodie coeur %_', p_status: 'contacté', p_service: 'Particulier', p_follow_up: true,
      p_sort: 'follow-up', p_view: 'active', p_page: 2, p_limit: 25,
    })
  })
  it('returns global counters independently from a filtered empty page', async () => {
    const response = await GET(request('?q=unknown'))
    expect(await response.json()).toMatchObject({ tickets: [], count: 0, stats: { new: 7, followUp: 2 } })
    expect(response.headers.get('cache-control')).toContain('no-store')
  })
  it('allows administrators to read trash', async () => {
    expect((await GET(request('?view=trash'))).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_list_tickets', expect.objectContaining({ p_view: 'trash' }))
  })
  it('blocks trash and its count for collaborators', async () => {
    mocks.requirePermission.mockResolvedValue({ id: 'staff', role: 'moderator' })
    expect((await GET(request('?view=trash'))).status).toBe(403)
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect(await (await GET(request())).json()).toMatchObject({ stats: { trash: 0 } })
  })
  it.each(['?page=0', '?page=1.5', '?limit=0', '?limit=1001', '?view=everything', '?status=admin', '?service=invalid', '?followUp=true', '?sort=sql', '?unknown=1', `?q=${'x'.repeat(121)}`])('rejects unsupported or excessive filters %s', async query => {
    expect((await GET(request(query))).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('keeps phone search formatting available for the SQL normalizer', () => {
    expect(parseTicketListQuery(new URLSearchParams({ q: '06 12.34-56(78)' })).q).toBe('06 12.34-56(78)')
  })
  it('uses a controlled unavailable response when the listing database fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('private database details') })
    const response = await GET(request())
    expect(response.status).toBe(503)
    expect(await response.text()).not.toContain('private database details')
  })
})
