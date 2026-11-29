// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), from: vi.fn(), rpc: vi.fn() }))
vi.mock('@/lib/server/supabase', () => ({ createServiceClient: () => ({ from: mocks.from, rpc: mocks.rpc }) }))
vi.mock('@/lib/rbac', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lib/rbac')>()), requirePermission: mocks.requirePermission,
}))
import { ApiError } from '@/lib/server/http'
import { GET, POST } from '@/app/api/admin/tickets/route'
import { GET as getTicket, PATCH, DELETE as deleteTicket } from '@/app/api/admin/tickets/[id]/route'
import { GET as getHistory } from '@/app/api/admin/tickets/[id]/history/route'
import { PATCH as patchAppointment, DELETE as deleteAppointment } from '@/app/api/admin/appointments/[id]/route'

const ticketId = '40978303-627e-4073-a653-8419c160934f'
const idempotencyKey = 'ad292b28-9351-41ba-aabe-635f97e9c7a0'
const context = { params: Promise.resolve({ id: ticketId }) }
const base = { full_name: 'Client Test', city: 'La Garde-Freinet', description: 'Ordinateur à configurer.',
  service_type: 'Particulier', idempotency_key: idempotencyKey }

function request(method: string, data?: unknown, origin = 'https://example.com', query = '') {
  return new NextRequest(`https://example.com/api/admin/tickets${query}`, {
    method, headers: { origin, 'content-type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}),
  })
}
function databaseResult(data: unknown, error: unknown = null) {
  const chain = { insert: vi.fn(), update: vi.fn(), select: vi.fn(), eq: vi.fn(), order: vi.fn(),
    single: vi.fn().mockResolvedValue({ data, error }), maybeSingle: vi.fn().mockResolvedValue({ data, error }),
    range: vi.fn().mockResolvedValue({ data: [data], error, count: 1200 }) }
  for (const key of ['insert', 'update', 'select', 'eq', 'order'] as const) chain[key].mockReturnValue(chain)
  mocks.from.mockReturnValue(chain)
  return chain
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.requirePermission.mockResolvedValue({ id: ticketId, role: 'admin' })
  mocks.rpc.mockResolvedValue({ data: { id: ticketId }, error: null })
})

describe('protected ticket workflow', () => {
  it('rejects unauthenticated reads before accessing customer data', async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError(401, 'Authentification requise.'))
    expect((await GET(request('GET'))).status).toBe(401)
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('reports the real count and explicit pagination instead of silently hiding more tickets', async () => {
    mocks.rpc.mockResolvedValue({ data: { tickets: [{ id: ticketId }], count: 1200, hasMore: true, page: 2, limit: 100, stats: { trash: 0 } }, error: null })
    const response = await GET(request('GET', undefined, 'https://example.com', '?page=2&limit=100'))
    expect(mocks.rpc).toHaveBeenCalledWith('admin_list_tickets', expect.objectContaining({ p_page: 2, p_limit: 100 }))
    expect(await response.json()).toMatchObject({ count: 1200, hasMore: true, page: 2 })
  })
  it('rejects invalid page sizes', async () => {
    expect((await GET(request('GET', undefined, 'https://example.com', '?limit=1001'))).status).toBe(400)
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('does not grant staff intake privileges to a customer who can create public tickets', async () => {
    mocks.requirePermission.mockResolvedValue({ id: ticketId, role: 'user' })
    expect((await POST(request('POST', { ...base, phone: '0662043891' }))).status).toBe(403)
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('rejects cross-origin writes before authentication or database calls', async () => {
    expect((await POST(request('POST', { ...base, phone: '0662043891' }, 'https://attacker.invalid'))).status).toBe(403)
    expect(mocks.requirePermission).not.toHaveBeenCalled()
  })
  it('allows a telephone enquiry without inventing an email address', async () => {
    const chain = databaseResult({ id: ticketId })
    expect((await POST(request('POST', { ...base, phone: '06 62 04 38 91' }))).status).toBe(201)
    expect(chain.insert).toHaveBeenCalledWith({ ...base, email: '', phone: '0662043891', status: 'nouveau' })
  })
  it('allows an email enquiry without a phone number', async () => {
    const chain = databaseResult({ id: ticketId })
    expect((await POST(request('POST', { ...base, email: 'test@example.com' }))).status).toBe(201)
    expect(chain.insert).toHaveBeenCalledWith({ ...base, email: 'test@example.com', phone: '', status: 'nouveau' })
  })
  it.each([
    base, { ...base, email: 'invalid' }, { ...base, phone: '123' },
    { ...base, phone: '0662043891', internal_notes: 'forbidden on intake' },
    { ...base, phone: '0662043891', idempotency_key: undefined },
  ])('rejects missing contact information, invalid contact or unexpected fields: %j', async body => {
    expect((await POST(request('POST', body))).status).toBe(400)
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('returns the existing request on an identical retry', async () => {
    const { idempotency_key: _key, ...fields } = base
    const chain = databaseResult({ id: ticketId, ...fields, email: '', phone: '0662043891' })
    chain.single.mockResolvedValue({ data: null, error: { code: '23505' } })
    const response = await POST(request('POST', { ...base, phone: '0662043891' }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ ticketId })
  })
  it('refuses to reuse an idempotency key for a different client', async () => {
    const chain = databaseResult({ id: ticketId, ...base, full_name: 'Autre client', email: '', phone: '0662043891' })
    chain.single.mockResolvedValue({ data: null, error: { code: '23505' } })
    expect((await POST(request('POST', { ...base, phone: '0662043891' }))).status).toBe(409)
  })
  it('updates only supplied workflow fields and uses an optimistic version check', async () => {
    const version = '2026-10-05T15:00:00.123456+00:00'
    const response = await PATCH(request('PATCH', { internal_notes: 'Rappeler demain.', expected_updated_at: version }), context)
    expect(response.status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mutate_ticket', { p_id: ticketId, p_action: 'edit',
      p_changes: { internal_notes: 'Rappeler demain.' }, p_expected_updated_at: version, p_actor_id: ticketId })
    expect(mocks.requirePermission).toHaveBeenCalledWith(expect.anything(), 'update:tickets')
  })
  it.each(['PT409', '40001'])('preserves a newer edit when the version no longer matches (%s)', async code => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code } })
    expect((await PATCH(request('PATCH', { status: 'contacté', expected_updated_at: '2026-10-05T15:00:00Z' }), context)).status).toBe(409)
  })
  it('returns not found for a removed request', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'P0002' } })
    expect((await PATCH(request('PATCH', { follow_up_at: null }), context)).status).toBe(404)
  })
  it('allows saving notes with a short description previously edited in the calendar', async () => {
    const version = '2026-10-05T15:00:00.123456+00:00'
    const response = await PATCH(request('PATCH', {
      description: 'Wi-Fi', internal_notes: 'Routeur à vérifier.', expected_updated_at: version,
    }), context)
    expect(response.status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mutate_ticket', expect.objectContaining({
      p_changes: { description: 'Wi-Fi', internal_notes: 'Routeur à vérifier.' }, p_expected_updated_at: version,
    }))
  })
  it.each([{}, { status: 'administrator' }, { internal_notes: 'x'.repeat(5001) }, { email: 'invalid' },
    { email: '', phone: '' }, { phone: '123' }, { full_name: 'x' }, { description: '   ' }, { deleted_at: null },
    { follow_up_at: 'tomorrow' }, { follow_up_at: '2026-10-05T10:00:00' }])('rejects invalid ticket changes: %j', async changes => {
    expect((await PATCH(request('PATCH', changes), context)).status).toBe(400)
    expect(mocks.from).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})

describe('ticket recovery and permanent deletion', () => {
  const version = '2026-10-07T12:00:00.123456Z'
  it('normalizes edited contacts and never exposes idempotency or user identifiers', async () => {
    mocks.rpc.mockResolvedValue({ data: { id: ticketId, email: '', phone: '0662043891',
      idempotency_key: idempotencyKey, user_id: ticketId }, error: null })
    const response = await PATCH(request('PATCH', { email: '', phone: '06 62 04 38 91', expected_updated_at: version }), context)
    expect(response.status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mutate_ticket', expect.objectContaining({ p_changes: { email: '', phone: '0662043891' } }))
    const body = await response.json()
    expect(body.ticket).not.toHaveProperty('idempotency_key')
    expect(body.ticket).not.toHaveProperty('user_id')
  })
  it('rejects deleting the only remaining contact inside the transaction', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '22023' } })
    expect((await PATCH(request('PATCH', { phone: '', expected_updated_at: version }), context)).status).toBe(400)
  })
  it.each(['trash', 'restore'])('requires an administrator for action %s', async action => {
    mocks.requirePermission.mockResolvedValue({ id: ticketId, role: 'moderator' })
    expect((await PATCH(request('PATCH', { action, expected_updated_at: version }), context)).status).toBe(403)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it.each(['trash', 'restore'])('requires a version for action %s', async action => {
    expect((await PATCH(request('PATCH', { action }), context)).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it.each(['trash', 'restore'])('runs %s with one transactional version check', async action => {
    expect((await PATCH(request('PATCH', { action, expected_updated_at: version }), context)).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mutate_ticket', { p_id: ticketId, p_action: action,
      p_changes: {}, p_expected_updated_at: version, p_actor_id: ticketId })
  })
  it('rejects mixed actions and edits rather than silently ignoring fields', async () => {
    expect((await PATCH(request('PATCH', { action: 'trash', status: 'terminé', expected_updated_at: version }), context)).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it.each([{ expected_updated_at: version }, { confirmation: 'SUPPRIMER' }, { confirmation: 'oui', expected_updated_at: version }])(
    'requires explicit confirmation and a version before permanent deletion: %j', async body => {
      expect((await deleteTicket(request('DELETE', body), context)).status).toBe(400)
      expect(mocks.rpc).not.toHaveBeenCalled()
    })
  it('deletes exactly the selected ticket in the transaction after confirmation', async () => {
    expect((await deleteTicket(request('DELETE', { confirmation: 'SUPPRIMER', expected_updated_at: version }), context)).status).toBe(200)
    expect(mocks.requirePermission).toHaveBeenCalledWith(expect.anything(), 'delete:tickets')
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mutate_ticket', { p_id: ticketId, p_action: 'delete',
      p_changes: {}, p_expected_updated_at: version, p_actor_id: ticketId })
  })
  it('checks same origin before destructive authentication and data access', async () => {
    expect((await deleteTicket(request('DELETE', { confirmation: 'SUPPRIMER', expected_updated_at: version }, 'https://attacker.invalid'), context)).status).toBe(403)
    expect(mocks.requirePermission).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('rejects deletion if permissions are refused', async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError(403, 'Permission refusée.'))
    expect((await deleteTicket(request('DELETE', { confirmation: 'SUPPRIMER', expected_updated_at: version }), context)).status).toBe(403)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it.each(['P0001', 'PT409', '40001'])('preserves a live or concurrently modified ticket (%s)', async code => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code } })
    expect((await deleteTicket(request('DELETE', { confirmation: 'SUPPRIMER', expected_updated_at: version }), context)).status).toBe(409)
  })
  it('hides trashed ticket details and history from moderators', async () => {
    databaseResult({ id: ticketId, deleted_at: version })
    mocks.requirePermission.mockResolvedValue({ id: ticketId, role: 'moderator' })
    expect((await getTicket(request('GET'), context)).status).toBe(404)
    expect((await getHistory(request('GET'), context)).status).toBe(404)
    expect(mocks.from).not.toHaveBeenCalledWith('ticket_history')
  })
})

describe('atomic appointment workflow', () => {
  it('sends completion to the transactional function instead of separately updating tables', async () => {
    expect((await patchAppointment(request('PATCH', { status: 'termine' }), context)).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_update_appointment', { p_id: ticketId, p_status: 'termine' })
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('uses the deletion function that reconciles ticket state', async () => {
    expect((await deleteAppointment(request('DELETE'), context)).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('admin_delete_appointment', { p_id: ticketId })
  })
  it('returns controlled 404 for a missing appointment', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'P0002' } })
    expect((await deleteAppointment(request('DELETE'), context)).status).toBe(404)
  })
  it('refuses changing or deleting appointments belonging to a trashed request', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'P0001' } })
    expect((await patchAppointment(request('PATCH', { status: 'termine' }), context)).status).toBe(409)
    expect((await deleteAppointment(request('DELETE'), context)).status).toBe(409)
  })
})
