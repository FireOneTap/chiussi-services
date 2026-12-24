// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({ broken: false, tasks: [] as (() => unknown)[], insert: vi.fn(), lookup: vi.fn(), rate: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('next/server', async original => ({
  ...await original<typeof import('next/server')>(), after: (task: () => unknown) => { if (mocks.broken) throw new Error('scope'); mocks.tasks.push(task) },
}))
vi.mock('@/lib/rateLimit', () => ({ checkTicketRateLimit: mocks.rate }))
vi.mock('@/lib/server/supabase', () => ({ createServiceClient: () => ({ from: () => ({
  insert: () => ({ select: () => ({ single: mocks.insert }) }),
  select: () => ({ eq: () => ({ maybeSingle: mocks.lookup }) }),
}) }) }))
import { POST } from '@/app/api/tickets/create/route'
import { sendTicketAlert } from '@/lib/server/ticketAlert'

const customer = { service_type: 'Particulier', full_name: 'Client Fictif', email: 'fictif@example.com', phone: '0600000000', city: 'Grimaud', description: 'Mon imprimante ne répond plus.' }
const key = '3f0e8a52-6a0b-4c39-9d53-0d8a2b8f1c11'
const post = (extra: Record<string, string> = {}) => POST(new NextRequest('https://example.com/api/tickets/create', {
  method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://example.com' },
  body: JSON.stringify({ ...customer, idempotency_key: key, ...extra }),
}))
const fetchMock = vi.fn()

beforeEach(() => {
  mocks.tasks.length = 0
  mocks.broken = false
  mocks.rate.mockResolvedValue({ success: true, resetTime: 0 })
  mocks.insert.mockResolvedValue({ data: { id: 'ticket-1' }, error: null })
  fetchMock.mockReset().mockResolvedValue(new Response('{}', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('RESEND_API_KEY', 'cle-de-test')
  vi.stubEnv('TICKET_ALERT_TO', 'alerte@example.com')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('ticket alert', () => {
  it('sends one alert, after the response, for a new request', async () => {
    expect((await post()).status).toBe(201)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(mocks.tasks).toHaveLength(1)
    await mocks.tasks[0]()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers['Idempotency-Key']).toBe('ticket-ticket-1')
    expect(JSON.parse(init.body).to).toEqual(['alerte@example.com'])
  })
  it('still confirms the saved request when the alert cannot be scheduled', async () => {
    mocks.broken = true
    expect((await post()).status).toBe(201)
  })
  it('never puts customer data in the e-mail', async () => {
    await post(); await mocks.tasks[0]()
    const { body } = fetchMock.mock.calls[0][1]
    for (const value of Object.values(customer)) expect(body).not.toContain(value)
  })
  it('does not alert twice when the same request is replayed', async () => {
    mocks.insert.mockResolvedValue({ data: null, error: { code: '23505' } })
    mocks.lookup.mockResolvedValue({ data: { id: 'ticket-1', ...customer }, error: null })
    expect((await post()).status).toBe(200)
    expect(mocks.tasks).toHaveLength(0)
  })
  it('does not alert when nothing was saved', async () => {
    mocks.insert.mockResolvedValue({ data: null, error: { code: 'XX000' } })
    expect((await post()).status).toBe(503)
    expect((await post({ website: 'robot' })).status).toBe(400)
    mocks.rate.mockResolvedValue({ success: false, resetTime: 0 })
    expect((await post()).status).toBe(429)
    expect(mocks.tasks).toHaveLength(0)
  })
  it.each(['RESEND_API_KEY', 'TICKET_ALERT_TO'])('stays off without %s', async name => {
    vi.stubEnv(name, '')
    expect(await sendTicketAlert('ticket-1')).toBe('disabled')
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('survives a refusal and a network failure without logging secrets', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 429 }))
    expect(await sendTicketAlert('ticket-1')).toBe('failed')
    fetchMock.mockRejectedValueOnce(new Error('cle-de-test alerte@example.com'))
    expect(await sendTicketAlert('ticket-1')).toBe('failed')
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/cle-de-test|alerte@/)
  })
})
