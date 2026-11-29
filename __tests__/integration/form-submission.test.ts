// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ database: vi.fn(), rate: vi.fn(), insert: vi.fn(), lookup: vi.fn(), insertPayload: undefined as unknown }))
vi.mock('@/lib/server/supabase', () => ({ createServiceClient: mocks.database }))
vi.mock('@/lib/rateLimit', () => ({ checkTicketRateLimit: mocks.rate }))
import { POST } from '@/app/api/tickets/create/route'

const id = 'b73209e0-fcc6-4c31-bd46-90ab939d1edc'
const fields = { full_name: 'Test Client', email: 'test@example.invalid', phone: '0612345678',
  city: 'La Garde-Freinet', service_type: 'Particulier', description: 'Une demande de test synthétique' }
function request(body: unknown = { ...fields, idempotency_key: id }, origin = 'https://example.com') {
  return new NextRequest('https://example.com/api/tickets/create', { method: 'POST',
    headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.rate.mockResolvedValue({ success: true })
  mocks.insert.mockResolvedValue({ data: { id }, error: null })
  mocks.lookup.mockResolvedValue({ data: { id, ...fields }, error: null })
  mocks.database.mockReturnValue({ from: () => ({
    insert: (value: unknown) => { mocks.insertPayload = value; return { select: () => ({ single: mocks.insert }) } },
    select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }),
  }) })
})
describe('Ticket intake endpoint', () => {
  it('accepts and preserves a validated description up to 2000 characters', async () => {
    const response = await POST(request({ ...fields, description: 'a'.repeat(2000), idempotency_key: id }))
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ success: true, ticketId: id })
    expect(mocks.insertPayload).toMatchObject({ description: 'a'.repeat(2000), status: 'nouveau', idempotency_key: id })
  })
  it.each([
    { ...fields, description: 'a'.repeat(2001) }, { ...fields, full_name: 'A' },
    { ...fields, email: 'invalid' }, { ...fields, phone: '+3361234567' },
    { ...fields, service_type: 'admin' }, { ...fields, website: 'spam' },
    { ...fields, idempotency_key: 'not-a-uuid' },
  ])('rejects invalid inputs before any privileged database access', async body => {
    const response = await POST(request(body))
    expect(response.status).toBe(400)
    expect(mocks.database).not.toHaveBeenCalled()
  })
  it('rejects foreign origins before rate limiting or database access', async () => {
    expect((await POST(request(fields, 'https://attacker.invalid'))).status).toBe(403)
    expect(mocks.rate).not.toHaveBeenCalled()
    expect(mocks.database).not.toHaveBeenCalled()
  })
  it('enforces the body size even without a content-length header', async () => {
    expect((await POST(request({ ...fields, description: 'x'.repeat(17000) }))).status).toBe(413)
    expect(mocks.database).not.toHaveBeenCalled()
  })
  it('returns a controlled retry response when the rate limit is reached', async () => {
    mocks.rate.mockResolvedValue({ success: false, resetTime: Date.now() + 60000 })
    const response = await POST(request())
    expect(response.status).toBe(429)
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(mocks.database).not.toHaveBeenCalled()
  })
  it('replays the original ticket when the database detects the same request key', async () => {
    mocks.insert.mockResolvedValue({ data: null, error: { code: '23505' } })
    const response = await POST(request())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true, ticketId: id })
  })
  it('does not disclose an existing ticket if its request key is reused with other content', async () => {
    mocks.insert.mockResolvedValue({ data: null, error: { code: '23505' } })
    const response = await POST(request({ ...fields, email: 'different@example.invalid', idempotency_key: id }))
    expect(response.status).toBe(409)
    expect(await response.text()).not.toContain(id)
  })
  it('never returns database errors or credentials to the browser', async () => {
    mocks.insert.mockResolvedValue({ data: null, error: { message: 'private-database-detail' } })
    const response = await POST(request())
    expect(response.status).toBe(503)
    expect(await response.text()).not.toContain('private-database-detail')
  })
})
