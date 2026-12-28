// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('server-only', () => ({}))
const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), rpc: vi.fn() }))
vi.mock('@/lib/server/supabase', () => ({ createServiceClient: () => ({ rpc: mocks.rpc }) }))
vi.mock('@/lib/rbac', async importOriginal => ({ ...(await importOriginal<typeof import('@/lib/rbac')>()), requirePermission: mocks.requirePermission }))
import { ApiError } from '@/lib/server/http'
import { ROLE_PERMISSIONS } from '@/lib/rbac'
import { parseEuros, shiftDay, today } from '@/lib/app/format'
import { GET as getDay } from '@/app/api/app/day/route'
import { GET as getClients, POST as addClient } from '@/app/api/app/clients/route'
import { GET as getClient, PATCH as editClient } from '@/app/api/app/clients/[id]/route'
import { POST as addVisit } from '@/app/api/app/clients/[id]/visits/route'
import { POST as addPayment } from '@/app/api/app/clients/[id]/payments/route'
import { PATCH as editVisit } from '@/app/api/app/visits/[id]/route'
import { POST as complete } from '@/app/api/app/visits/[id]/complete/route'
import { POST as reopen } from '@/app/api/app/visits/[id]/reopen/route'
import { GET as getUpcoming } from '@/app/api/app/upcoming/route'
import { GET as getMonth } from '@/app/api/app/month/route'
import { GET as getExport } from '@/app/api/app/export/route'
import { messageChoices, owed, smsLink } from '@/lib/app/messages'
import { backupPage } from '@/lib/app/backup'
import { shiftMonth } from '@/lib/app/format'
import type { Backup, ClientFile } from '@/lib/app/schemas'

const id = '40978303-627e-4073-a653-8419c160934f'
const context = { params: Promise.resolve({ id }) }
const done = { expected: '2026-12-27T10:00:00.123456+00:00', key: id, minutes: 60, tasks: [{ t: 'Essai', done: true }], note: '', on_plan: false, price_cents: 6000, payment: { amount_cents: 4050, method: 'especes' } }
const request = (method = 'GET', data?: unknown, origin = 'https://example.com') => new NextRequest('https://example.com/api/app/day?day=2027-01-09',
  { method, headers: { origin, 'content-type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}) })
beforeEach(() => { vi.clearAllMocks(); mocks.requirePermission.mockResolvedValue({ id, role: 'admin' }); mocks.rpc.mockResolvedValue({ data: {}, error: null }) })

describe('application clients', () => {
  it('réserve les fiches à l’administrateur', () => {
    expect(ROLE_PERMISSIONS.admin).toContain('manage:clients')
    expect(ROLE_PERMISSIONS.moderator).not.toContain('manage:clients')
    expect(ROLE_PERMISSIONS.user).not.toContain('manage:clients')
  })
  it('refuse chaque route sans la permission, avant tout accès aux données', async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError(403, 'Permission refusée.'))
    const results = await Promise.all([getDay(request()), getClients(request()), getClient(request(), context), addClient(request('POST', {})), editClient(request('PATCH', {}), context),
      addVisit(request('POST', {}), context), addPayment(request('POST', {}), context), editVisit(request('PATCH', {}), context), complete(request('POST', done), context), reopen(request('POST', {}), context),
      getUpcoming(request()), getMonth(request()), getExport(request())])
    expect(results.map(result => result.status)).toEqual(Array(13).fill(403))
    for (const [, permission] of mocks.requirePermission.mock.calls) expect(permission).toBe('manage:clients')
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('refuse une écriture venue d’un autre site', async () => {
    const results = await Promise.all([addClient(request('POST', {}, 'https://autre.example')), editClient(request('PATCH', {}, 'https://autre.example'), context), addVisit(request('POST', {}, 'https://autre.example'), context),
      addPayment(request('POST', {}, 'https://autre.example'), context), editVisit(request('PATCH', {}, 'https://autre.example'), context), complete(request('POST', done, 'https://autre.example'), context), reopen(request('POST', { expected: done.expected }, 'https://autre.example'), context)])
    expect(results.map(result => result.status)).toEqual(Array(7).fill(403))
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('transmet la visite, la version lue et la clé anti-doublon', async () => {
    expect((await complete(request('POST', done), context)).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('app_visit_complete', { p_id: id, p_expected: done.expected, p_minutes: 60, p_tasks: done.tasks, p_note: '', p_on_plan: false, p_price: 6000, p_key: id, p_amount: 4050, p_method: 'especes' })
  })
  it('rouvre une visite seulement avec la version lue', async () => {
    expect((await reopen(request('POST', {}), context)).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect((await reopen(request('POST', { expected: done.expected }), context)).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('app_visit_reopen', { p_id: id, p_expected: done.expected })
  })
  it('refuse les saisies incohérentes', async () => {
    for (const change of [{ on_plan: true }, { minutes: 0 }, { payment: { amount_cents: 0, method: 'especes' } }, { payment: { amount_cents: 10, method: 'or' } }, { price_cents: 10.5 }, { extra: 1 }])
      expect((await complete(request('POST', { ...done, ...change }), context)).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('explique les refus de la base sans montrer le détail technique', async () => {
    for (const [code, status] of [['PT409', 409], ['PT422', 400], ['PT423', 400], ['P0001', 409], ['P0002', 404], ['XX000', 503]] as const) {
      mocks.rpc.mockResolvedValue({ data: null, error: { code, message: 'secret interne' } })
      const response = await complete(request('POST', done), context)
      expect(response.status).toBe(status); expect(await response.text()).not.toContain('secret')
    }
  })
  it('lit les montants sans jamais deviner', () => {
    expect(['55', '40,50', '40.5', '1 200 €', '0'].map(parseEuros)).toEqual([5500, 4050, 4050, 120000, 0])
    expect(['', 'abc', '-5', '1,234', '5e3', '1.2.3'].map(parseEuros)).toEqual(Array(6).fill(null))
  })
  it('n’accepte qu’un mois lisible', async () => {
    const month = (value: string) => getMonth(new NextRequest('https://example.com/api/app/month?month=' + value))
    for (const value of ['', '2027-13', '2027-1', '2027-01-01']) expect((await month(value)).status).toBe(400)
    expect(mocks.rpc).not.toHaveBeenCalled()
    expect((await month('2027-01')).status).toBe(200)
    expect(mocks.rpc).toHaveBeenCalledWith('app_month', { p_month: '2027-01-01' })
    expect([shiftMonth('2027-01', -1), shiftMonth('2026-12', 1)]).toEqual(['2026-12', '2027-01'])
  })
  it('ne réclame que des visites terminées', () => {
    const visit = (status: string, day: string, price_cents: number) => ({ status, day, time: '14:00', price_cents })
    const file = (visits: unknown[], amount = 0) => ({ visits, payments: amount ? [{ amount_cents: amount }] : [] }) as unknown as ClientFile
    const kinds = (value: ClientFile) => messageChoices(value, '2027-01-09').map(choice => choice[0])
    expect(owed(file([visit('prevue', '2027-01-09', 6000)]))).toBe(0)
    expect(kinds(file([visit('prevue', '2027-01-09', 6000)]))).toEqual(['confirmer', 'retard', 'libre'])
    expect(kinds(file([visit('prevue', '2027-01-12', 6000), visit('terminee', '2027-01-02', 6000)], 2000))).toEqual(['confirmer', 'paiement', 'libre'])
    expect(kinds(file([visit('prevue', '2027-01-02', 6000), visit('annulee', '2027-01-20', 6000)]))).toEqual(['libre'])
    expect(messageChoices(file([visit('terminee', '2027-01-02', 6000)], 1950), '2027-01-09')[0][2]).toContain('il reste 40,50 € à régler')
    expect(smsLink('0600000000', 'à & b?')).toBe('sms:0600000000?body=%C3%A0%20%26%20b%3F')
  })
  it('fait une copie lisible, complète et sans code actif', () => {
    const data = { exported_at: '2027-01-09T10:00:00+00:00', visits: [], reopenings: [], clients: [{ id, ref: null, name: '<img src=x onerror=alert(1)></script>', phone: '', email: '', address: '', city: '', ask: '', plan_total_minutes: null, plan_left_minutes: null, updated_at: '' }],
      payments: [{ id, client_id: id, visit_id: null, amount_cents: 4050, method: 'especes', received_at: '2027-01-09T10:00:00+00:00', cancelled_at: null }] } as Backup
    const page = backupPage(data)
    expect(page).not.toContain('<img'); expect(page.match(/<\/script>/g)).toHaveLength(1); expect(page).toContain('40,50')
    expect(JSON.parse(/id="donnees">(.*)<\/script>/.exec(page)![1])).toEqual(data)
  })
  it('suit le jour de Paris', () => {
    expect(today(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(today(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-01')
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28')
  })
})
