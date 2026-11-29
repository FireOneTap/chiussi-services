import { test as base, expect, type Page } from '@playwright/test'
import type { Ticket } from '../../components/admin/TicketUtils'

type RecordedRequest = { method: string; path: string; query: Record<string, string>; body: Record<string, unknown> }
type FixtureTicket = Ticket & { appointment_count?: number }
type HistoryEvent = { id: string; action: string; created_at: string }
type AdminFixture = {
  role: 'admin' | 'moderator'
  tickets: FixtureTicket[]
  history: Record<string, HistoryEvent[]>
  requests: RecordedRequest[]
  createFailures: number
  patchConflicts: number
}

const primaryId = '24cc75ea-e406-431d-921e-df0f73a0e7a7'
const createdId = '9c0b996d-3d90-4e77-afbb-fd411369c898'
const originalVersion = '2026-10-05T15:00:00.123456+00:00'
function sampleTickets(): FixtureTicket[] {
  return [
    { id: primaryId, full_name: 'Élise Martin', email: 'elise@example.invalid', phone: '0600000001',
      city: 'Cogolin', description: 'L’ordinateur ne démarre plus.', service_type: 'Particulier', status: 'nouveau',
      created_at: new Date().toISOString(), internal_notes: 'Premier appel reçu.', follow_up_at: null, updated_at: originalVersion,
      deleted_at: null, appointment_count: 0 },
    { id: '36f8e6d8-f31a-4d08-953f-ab6d40d24b91', full_name: 'Karim Bernard', email: 'karim@example.invalid', phone: '0600000002',
      city: 'Saint-Tropez', description: 'Configuration du réseau professionnel.', service_type: 'Professionnel', status: 'en cours',
      created_at: '2026-10-01T10:00:00Z', internal_notes: '', follow_up_at: null, updated_at: originalVersion, deleted_at: null, appointment_count: 0 },
    { id: '4a2dd2e1-ceb4-45c5-ab34-2b60dd6af5d2', full_name: 'Camille Robert', email: 'camille@example.invalid', phone: '0600000003',
      city: 'Grimaud', description: 'Installation de l’imprimante terminée.', service_type: 'Particulier', status: 'terminé',
      created_at: '2026-09-29T10:00:00Z', internal_notes: '', follow_up_at: null, updated_at: originalVersion, deleted_at: null, appointment_count: 0 },
  ]
}

const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const isActive = (ticket: FixtureTicket) => !ticket.deleted_at && !['terminé', 'annulé'].includes(ticket.status)
const isDue = (ticket: FixtureTicket) => isActive(ticket) && !!ticket.follow_up_at && Date.parse(ticket.follow_up_at) <= Date.now()

function listResponse(tickets: FixtureTicket[], query: URLSearchParams) {
  const stats = {
    new: tickets.filter(ticket => !ticket.deleted_at && ticket.status === 'nouveau').length,
    open: tickets.filter(isActive).length,
    followUp: tickets.filter(isDue).length,
    completed: tickets.filter(ticket => !ticket.deleted_at && ticket.status === 'terminé').length,
    trash: tickets.filter(ticket => !!ticket.deleted_at).length,
  }
  const needle = normalizeSearch(query.get('q') || '')
  const phoneNeedle = needle.replace(/[\s.()\-]/g, '')
  const status = query.get('status') || 'all'
  const service = query.get('service') || 'all'
  const selected = tickets.filter(ticket => {
    const matchesText = normalizeSearch([ticket.full_name, ticket.email, ticket.phone, ticket.city].join(' ')).includes(needle)
    const matchesPhone = /^\+?\d+$/.test(phoneNeedle) && ticket.phone.replace(/[\s.()\-]/g, '').includes(phoneNeedle)
    return (query.get('view') === 'trash' ? !!ticket.deleted_at : !ticket.deleted_at)
      && (!needle || matchesText || matchesPhone)
      && (status === 'all' || (status === 'active' ? isActive(ticket) : ticket.status === status))
      && (service === 'all' || ticket.service_type === service)
      && (query.get('followUp') !== '1' || isDue(ticket))
  }).sort((left, right) => {
    if (query.get('sort') === 'oldest') return Date.parse(left.created_at) - Date.parse(right.created_at)
    if (query.get('sort') === 'follow-up') return (left.follow_up_at ? Date.parse(left.follow_up_at) : Infinity) - (right.follow_up_at ? Date.parse(right.follow_up_at) : Infinity)
    return Date.parse(right.created_at) - Date.parse(left.created_at)
  })
  const page = Number(query.get('page') || 1)
  const limit = Number(query.get('limit') || 25)
  return { success: true, tickets: selected.slice((page - 1) * limit, page * limit), count: selected.length,
    page, limit, hasMore: selected.length > page * limit, stats }
}

// UI-only fixtures: the fake cookie passes the middleware's UX redirect, never API authentication.
// Every API request is intercepted. Refuse nonlocal servers to keep this suite away from production.
const test = base.extend<{ admin: AdminFixture }>({
  admin: async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL || 'http://localhost:3000')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Admin UI fixtures require a local test server.')
    const state: AdminFixture = { role: 'admin', tickets: sampleTickets(), history: {}, requests: [], createFailures: 0, patchConflicts: 0 }
    const unexpected: string[] = []
    await context.addCookies([{ name: 'sb-access-token', value: 'ui-fixture-not-a-valid-token', url: origin.origin, httpOnly: true, sameSite: 'Lax' }])
    await context.route(/https:\/\/[^/]+\.supabase\.co\//, async route => {
      unexpected.push('Unexpected direct Supabase request')
      await route.abort()
    })
    await context.route('**/api/**', async route => {
      const request = route.request()
      const url = new URL(request.url())
      const path = url.pathname
      const method = request.method()
      const body = method === 'GET' ? {} : (request.postDataJSON() || {}) as Record<string, unknown>
      state.requests.push({ method, path, query: Object.fromEntries(url.searchParams), body })
      if (path === '/api/auth/me') {
        const permissions = ['view:admin', 'read:tickets', 'create:tickets', 'update:tickets', 'manage:appointments']
        if (state.role === 'admin') permissions.push('manage:users', 'delete:tickets')
        await route.fulfill({ json: { authenticated: true, user: { id: primaryId, email: 'admin-ui@example.invalid', role: state.role },
          permissions, expiresAt: Date.now() + 3600000 } })
      } else if (path === '/api/auth/refresh' || path === '/api/auth/logout') {
        await route.fulfill({ json: { success: true } })
      } else if (path === '/api/admin/tickets' && method === 'GET') {
        await route.fulfill({ json: listResponse(state.tickets, url.searchParams) })
      } else if (path === '/api/admin/tickets' && method === 'POST') {
        if (state.createFailures-- > 0) { await route.fulfill({ status: 503, json: { error: 'Connexion indisponible. Réessayez.' } }); return }
        const ticket = { ...body, id: createdId, status: 'nouveau', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          internal_notes: '', follow_up_at: null, deleted_at: null, appointment_count: 0 } as unknown as FixtureTicket
        state.tickets.unshift(ticket)
        await route.fulfill({ status: 201, json: { success: true, ticketId: ticket.id, ticket } })
      } else if (/^\/api\/admin\/tickets\/[^/]+\/history$/.test(path) && method === 'GET') {
        const id = path.split('/').at(-2)!
        await route.fulfill({ json: { events: state.history[id] || [] } })
      } else if (/^\/api\/admin\/tickets\/[^/]+$/.test(path) && method === 'GET') {
        const ticket = state.tickets.find(item => item.id === path.split('/').at(-1))
        await route.fulfill(ticket ? { json: { success: true, ticket } } : { status: 404, json: { error: 'Demande introuvable.' } })
      } else if (path.startsWith('/api/admin/tickets/') && method === 'PATCH') {
        if (state.patchConflicts-- > 0) { await route.fulfill({ status: 409, json: { error: 'Cette demande a été modifiée ailleurs. Actualisez-la avant de réessayer.' } }); return }
        const index = state.tickets.findIndex(ticket => ticket.id === path.split('/').at(-1))
        if (index === -1) { await route.fulfill({ status: 404, json: { error: 'Demande introuvable.' } }); return }
        const { expected_updated_at: _expected, action, ...changes } = body
        if ((action === 'trash' || action === 'restore') && state.role !== 'admin') {
          await route.fulfill({ status: 403, json: { error: 'Accès refusé.' } }); return
        }
        if (action === 'trash') changes.deleted_at = new Date().toISOString()
        if (action === 'restore') changes.deleted_at = null
        state.tickets[index] = { ...state.tickets[index], ...changes, updated_at: new Date().toISOString() }
        await route.fulfill({ json: { success: true, ticket: state.tickets[index] } })
      } else if (path.startsWith('/api/admin/tickets/') && method === 'DELETE') {
        const ticket = state.tickets.find(item => item.id === path.split('/').at(-1))
        if (state.role !== 'admin') { await route.fulfill({ status: 403, json: { error: 'Accès refusé.' } }); return }
        if (!ticket?.deleted_at || body.confirmation !== 'SUPPRIMER') {
          await route.fulfill({ status: 400, json: { error: 'Confirmation de suppression requise.' } }); return
        }
        state.tickets = state.tickets.filter(item => item.id !== ticket.id)
        await route.fulfill({ json: { success: true } })
      } else if (path === '/api/admin/appointments' && method === 'GET') {
        await route.fulfill({ json: { appointments: [] } })
      } else if (path === '/api/admin/appointments' && method === 'POST') {
        state.tickets = state.tickets.map(ticket => ticket.id === body.ticket_id ? { ...ticket, status: 'planifié' } : ticket)
        await route.fulfill({ status: 201, json: { success: true, appointmentId: 'c41e2808-f6e2-40a5-83e7-df4b15a9fb78' } })
      } else {
        unexpected.push(`${method} ${path}`)
        await route.fulfill({ status: 503, json: { error: 'API not included in this local UI fixture.' } })
      }
    })
    await use(state)
    expect(unexpected, 'All administrator APIs must be mocked; no data service may be contacted.').toEqual([])
  },
})

// Deliberately use a different browser timezone: the company schedules interventions in France.
test.use({ timezoneId: 'America/Los_Angeles' })

async function openDashboard(page: Page) {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Demandes/i)
}

test('La recherche retrouve les noms sans accents et le tableau ne déborde pas', async ({ page, admin }) => {
  await openDashboard(page)
  await page.getByRole('searchbox').fill('elise')
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Karim Bernard', exact: true })).toHaveCount(0)
  expect(admin.requests.some(request => request.path === '/api/admin/tickets' && request.query.q === 'elise')).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(admin.requests.filter(request => request.method === 'POST')).toHaveLength(0)
})

test('Les pages et les filtres interrogent toutes les demandes et les compteurs restent globaux', async ({ page, admin }) => {
  const sample = admin.tickets[0]
  admin.tickets = Array.from({ length: 31 }, (_, index) => ({
    ...sample, id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    full_name: `Client ${String(index + 1).padStart(2, '0')}`,
    created_at: new Date(Date.UTC(2026, 9, 1, 12, 31 - index)).toISOString(),
    status: index === 30 ? 'en cours' : 'nouveau',
    service_type: index === 30 ? 'Professionnel' : 'Particulier',
  }))
  await openDashboard(page)
  const newMetric = page.getByRole('button', { name: /Nouvelles demandes/ })
  const openMetric = page.getByRole('button', { name: /Dossiers en cours/ })
  await expect(newMetric.locator('strong')).toHaveText('30')
  await expect(openMetric.locator('strong')).toHaveText('31')
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 01', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 31', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Page suivante', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 31', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 01', exact: true })).toHaveCount(0)
  expect(admin.requests.some(request => request.path === '/api/admin/tickets' && request.query.page === '2')).toBe(true)
  await page.getByRole('searchbox').fill('Client 31')
  await expect.poll(() => admin.requests.filter(request => request.path === '/api/admin/tickets').at(-1)?.query).toMatchObject({ q: 'Client 31', page: '1' })
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 31', exact: true })).toBeVisible()
  await expect(newMetric.locator('strong')).toHaveText('30')
  await expect(openMetric.locator('strong')).toHaveText('31')
  await page.getByRole('combobox', { name: 'Filtrer par type de demande', exact: true }).selectOption('Professionnel')
  await page.getByRole('combobox', { name: 'Filtrer par statut', exact: true }).selectOption('en cours')
  await expect.poll(() => admin.requests.filter(request => request.path === '/api/admin/tickets').at(-1)?.query)
    .toMatchObject({ q: 'Client 31', service: 'Professionnel', status: 'en cours', page: '1' })
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Client 31', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('Le filtre des relances ignore les dossiers terminés et ceux placés à la corbeille', async ({ page, admin }) => {
  admin.tickets[0].follow_up_at = '2020-01-01T10:00:00Z'
  admin.tickets[1].follow_up_at = '2020-01-01T10:00:00Z'
  admin.tickets[1].deleted_at = '2020-01-02T10:00:00Z'
  admin.tickets[2].follow_up_at = '2020-01-01T10:00:00Z'
  await openDashboard(page)
  await expect(page.getByRole('button', { name: /À relancer/ }).locator('strong')).toHaveText('1')
  await page.getByRole('checkbox', { name: /À relancer/ }).check()
  await expect.poll(() => admin.requests.filter(request => request.path === '/api/admin/tickets').at(-1)?.query.followUp).toBe('1')
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Karim Bernard', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Camille Robert', exact: true })).toHaveCount(0)
})

test('L’export CSV contient la page filtrée et protège les cellules de tableur', async ({ page, admin }) => {
  admin.tickets[0].full_name = '=HYPERLINK("https://example.invalid")'
  await openDashboard(page)
  await page.getByRole('searchbox').fill('elise@example.invalid')
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Karim Bernard', exact: true })).toHaveCount(0)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Exporter cette page/ }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^chiussi-demandes-page-1-\d{4}-\d{2}-\d{2}\.csv$/)
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  const content = Buffer.concat(chunks).toString('utf8')
  expect(content.trim().split('\r\n')).toHaveLength(2)
  expect(content).toContain("'\u003dHYPERLINK")
  expect(content).toContain('elise@example.invalid')
  expect(content).not.toContain('karim@example.invalid')
  expect(content).not.toContain('Premier appel reçu.')
})

test('Les coordonnées et le besoin se modifient sans perdre le brouillon lors d’un conflit', async ({ page, admin }) => {
  admin.patchConflicts = 1
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Élise Martin', exact: true })
  await dialog.getByRole('button', { name: 'Coordonnées et besoin', exact: true }).click()
  await dialog.getByLabel('Nom du client', { exact: true }).fill('Élise Martin Dupont')
  await dialog.getByLabel('Commune', { exact: true }).fill('Grimaud')
  await dialog.getByLabel('Téléphone', { exact: true }).fill('0600000010')
  await dialog.getByLabel('Adresse e-mail', { exact: true }).fill('elise.updated@example.invalid')
  await dialog.getByRole('combobox', { name: 'Type de demande', exact: true }).selectOption('Professionnel')
  await dialog.getByLabel(/^Besoin du client/).fill('Ordinateur professionnel : démarrage et sauvegarde à vérifier.')
  await dialog.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('modifiée ailleurs')
  await expect(dialog.getByLabel('Nom du client', { exact: true })).toHaveValue('Élise Martin Dupont')
  await expect(dialog.getByLabel('Téléphone', { exact: true })).toHaveValue('0600000010')
  await expect(dialog.getByLabel(/^Besoin du client/)).toHaveValue('Ordinateur professionnel : démarrage et sauvegarde à vérifier.')
  expect(admin.requests.find(request => request.method === 'PATCH')?.body).toMatchObject({
    full_name: 'Élise Martin Dupont', city: 'Grimaud', phone: '0600000010', email: 'elise.updated@example.invalid',
    service_type: 'Professionnel', description: 'Ordinateur professionnel : démarrage et sauvegarde à vérifier.',
    expected_updated_at: originalVersion,
  })
  page.once('dialog', prompt => { void prompt.dismiss() })
  await dialog.getByRole('button', { name: 'Recharger la dernière version', exact: true }).click()
  await expect(dialog.getByLabel('Téléphone', { exact: true })).toHaveValue('0600000010')
  page.once('dialog', prompt => { void prompt.accept() })
  await dialog.getByRole('button', { name: 'Recharger la dernière version', exact: true }).click()
  await expect(dialog.getByLabel('Téléphone', { exact: true })).toHaveValue('0600000001')
  await expect(dialog.getByLabel('Nom du client', { exact: true })).toHaveValue('Élise Martin')
  expect(admin.requests.some(request => request.method === 'GET' && request.path === `/api/admin/tickets/${primaryId}`)).toBe(true)
})

test('La corbeille exige une confirmation, permet de restaurer et protège la suppression définitive', async ({ page, admin }) => {
  admin.tickets[0].appointment_count = 2
  await openDashboard(page)
  const openTicket = page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true })
  await openTicket.click()
  const detail = page.getByRole('dialog', { name: 'Élise Martin', exact: true })
  await expect(detail.getByRole('button', { name: 'Supprimer définitivement', exact: true })).toHaveCount(0)
  await detail.getByRole('button', { name: 'Mettre à la corbeille', exact: true }).click()
  const trash = page.getByRole('dialog', { name: 'Mettre à la corbeille', exact: true })
  await expect(trash).toContainText('rendez-vous seront masqués')
  await trash.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(trash).not.toBeVisible()
  expect(admin.requests.filter(request => ['PATCH', 'DELETE'].includes(request.method))).toHaveLength(0)
  await detail.getByRole('button', { name: 'Mettre à la corbeille', exact: true }).click()
  await trash.getByRole('button', { name: 'Mettre à la corbeille', exact: true }).click()
  await expect(detail).not.toBeVisible()
  await expect(openTicket).toHaveCount(0)
  const firstTrash = admin.requests.find(request => request.method === 'PATCH')!
  expect(firstTrash.body).toEqual({ action: 'trash', expected_updated_at: originalVersion })
  expect(admin.tickets.find(ticket => ticket.id === primaryId)).toMatchObject({ internal_notes: 'Premier appel reçu.', appointment_count: 2 })
  await page.getByRole('button', { name: /^Corbeille 1$/ }).click()
  await openTicket.click()
  await expect(detail.getByRole('button', { name: 'Planifier', exact: true })).toHaveCount(0)
  await expect(detail.getByRole('button', { name: 'Enregistrer', exact: true })).toHaveCount(0)
  await expect(detail.getByLabel(/Notes internes/)).toBeDisabled()
  await detail.getByRole('button', { name: 'Restaurer la demande', exact: true }).click()
  const restore = page.getByRole('dialog', { name: 'Restaurer la demande', exact: true })
  await restore.getByRole('button', { name: 'Restaurer la demande', exact: true }).click()
  await expect(detail).not.toBeVisible()
  await expect(openTicket).toHaveCount(0)
  await page.getByRole('button', { name: 'Demandes', exact: true }).click()
  await openTicket.click()
  await expect(detail.getByLabel(/Notes internes/)).toHaveValue('Premier appel reçu.')
  expect(admin.tickets.find(ticket => ticket.id === primaryId)?.deleted_at).toBeNull()
  await detail.getByRole('button', { name: 'Mettre à la corbeille', exact: true }).click()
  await trash.getByRole('button', { name: 'Mettre à la corbeille', exact: true }).click()
  await expect(detail).not.toBeVisible()
  await page.getByRole('button', { name: /^Corbeille 1$/ }).click()
  await openTicket.click()
  await detail.getByRole('button', { name: 'Supprimer définitivement', exact: true }).click()
  const purge = page.getByRole('dialog', { name: 'Supprimer définitivement', exact: true })
  const purgeButton = purge.getByRole('button', { name: 'Supprimer définitivement', exact: true })
  await expect(purge).toContainText('irréversible')
  await expect(purgeButton).toBeDisabled()
  await purge.getByLabel('Tapez SUPPRIMER pour confirmer', { exact: true }).fill('supprimer')
  await expect(purgeButton).toBeDisabled()
  await purge.getByRole('button', { name: 'Annuler', exact: true }).click()
  expect(admin.requests.filter(request => request.method === 'DELETE')).toHaveLength(0)
  await detail.getByRole('button', { name: 'Supprimer définitivement', exact: true }).click()
  await expect(purge.getByLabel('Tapez SUPPRIMER pour confirmer', { exact: true })).toHaveValue('')
  await purge.getByLabel('Tapez SUPPRIMER pour confirmer', { exact: true }).fill('SUPPRIMER')
  await purgeButton.click()
  await expect(purge).not.toBeVisible()
  await expect(detail).not.toBeVisible()
  await expect(openTicket).toHaveCount(0)
  const deletions = admin.requests.filter(request => request.method === 'DELETE')
  expect(deletions).toHaveLength(1)
  expect(deletions[0].body).toEqual({ confirmation: 'SUPPRIMER', expected_updated_at: expect.any(String) })
  expect(admin.tickets.find(ticket => ticket.id === primaryId)).toBeUndefined()
})

test('Un collaborateur peut suivre les demandes mais ne peut pas accéder à leur suppression', async ({ page, admin }) => {
  admin.role = 'moderator'
  await openDashboard(page)
  await expect(page.getByRole('button', { name: /^Corbeille/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const detail = page.getByRole('dialog', { name: 'Élise Martin', exact: true })
  await expect(detail.getByRole('button', { name: 'Mettre à la corbeille', exact: true })).toHaveCount(0)
  await expect(detail.getByRole('button', { name: 'Supprimer définitivement', exact: true })).toHaveCount(0)
  await expect(detail.getByRole('button', { name: 'Restaurer la demande', exact: true })).toHaveCount(0)
  await detail.getByLabel(/Notes internes/).fill('Rappel pris en charge par le collaborateur.')
  await detail.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(detail.getByRole('status')).toContainText('enregistrées')
  expect(admin.requests.filter(request => request.method === 'DELETE' || request.body.action)).toHaveLength(0)
})

test('L’historique affiche les actions de la demande sélectionnée', async ({ page, admin }) => {
  admin.history[primaryId] = [
    { id: 'event-3', action: 'contact_updated', created_at: '2026-10-07T10:15:00Z' },
    { id: 'event-2', action: 'appointment_created', created_at: '2026-10-07T10:10:00Z' },
    { id: 'event-1', action: 'created', created_at: '2026-10-07T10:00:00Z' },
  ]
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const detail = page.getByRole('dialog', { name: 'Élise Martin', exact: true })
  await detail.getByRole('button', { name: 'Historique', exact: true }).click()
  await expect(detail.getByRole('heading', { name: 'Historique de la demande', exact: true })).toBeVisible()
  await expect(detail.getByText('Coordonnées du client modifiées', { exact: true })).toBeVisible()
  await expect(detail.getByText('Rendez-vous ajouté', { exact: true })).toBeVisible()
  await expect(detail.getByText('Demande créée', { exact: true })).toBeVisible()
  expect(admin.requests.some(request => request.method === 'GET' && request.path === `/api/admin/tickets/${primaryId}/history`)).toBe(true)
  expect(admin.requests.filter(request => ['PATCH', 'POST', 'DELETE'].includes(request.method))).toHaveLength(0)
})

test('Le brouillon des coordonnées reste présent si la fermeture est annulée puis s’enregistre', async ({ page, admin }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const detail = page.getByRole('dialog', { name: 'Élise Martin', exact: true })
  await detail.getByRole('button', { name: 'Coordonnées et besoin', exact: true }).click()
  await detail.getByLabel('Téléphone', { exact: true }).fill('0600000077')
  await detail.getByLabel('Commune', { exact: true }).fill('La Garde-Freinet')
  await detail.getByLabel(/^Besoin du client/).fill('Préparer le nouvel ordinateur et transférer les documents.')
  page.once('dialog', prompt => { expect(prompt.message()).toContain('brouillon'); void prompt.dismiss() })
  await detail.getByRole('button', { name: 'Fermer', exact: true }).click()
  await expect(detail).toBeVisible()
  await expect(detail.getByLabel('Téléphone', { exact: true })).toHaveValue('0600000077')
  expect(admin.requests.filter(request => request.method === 'PATCH')).toHaveLength(0)
  await detail.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(detail.getByRole('status')).toContainText('enregistrées')
  await detail.getByRole('button', { name: 'Fermer', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  await expect(detail.getByRole('link', { name: '0600000077', exact: true })).toHaveAttribute('href', 'tel:0600000077')
  await expect(detail.getByRole('region', { name: 'Suivi de la demande', exact: true }).getByText('Préparer le nouvel ordinateur et transférer les documents.', { exact: true })).toBeVisible()
  expect(admin.tickets[0]).toMatchObject({ phone: '0600000077', city: 'La Garde-Freinet' })
})

test('Une demande manuelle exige un contact et garde sa clé après une panne', async ({ page, admin }) => {
  admin.createFailures = 1
  await openDashboard(page)
  await page.getByRole('button', { name: 'Nouvelle demande', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Ajouter une demande' })
  await dialog.getByLabel('Nom du client', { exact: true }).fill('Sophie Test')
  await dialog.getByLabel('Commune', { exact: true }).fill('La Garde-Freinet')
  await dialog.getByLabel(/Besoin du client/).fill('Installation d’un nouvel ordinateur portable.')
  await dialog.getByRole('button', { name: 'Créer la demande', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('au moins un téléphone')
  expect(admin.requests.filter(request => request.method === 'POST')).toHaveLength(0)
  await dialog.getByLabel('Téléphone', { exact: true }).fill('0600000004')
  await dialog.getByRole('button', { name: 'Créer la demande', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('Réessayez')
  await expect(dialog.getByLabel('Nom du client', { exact: true })).toHaveValue('Sophie Test')
  await dialog.getByRole('button', { name: 'Créer la demande', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  const sent = admin.requests.filter(request => request.path === '/api/admin/tickets' && request.method === 'POST')
  expect(sent).toHaveLength(2)
  expect(sent[0].body.idempotency_key).toMatch(/^[0-9a-f-]{36}$/)
  expect(sent[1].body.idempotency_key).toBe(sent[0].body.idempotency_key)
  expect(sent[1].body.email).toBe('')
  await expect(page.getByRole('button', { name: 'Ouvrir la demande de Sophie Test', exact: true })).toBeVisible()
})

test('Une modification concurrente préserve les notes, le statut et la relance saisis', async ({ page, admin }) => {
  admin.patchConflicts = 1
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Élise Martin' })
  await dialog.getByRole('combobox', { name: 'Avancement', exact: true }).selectOption('contacté')
  await dialog.getByLabel(/Notes internes/).fill('Rappeler après réception du matériel. Brouillon à conserver.')
  await dialog.getByLabel(/Prochaine relance/).fill('2030-02-01T10:30')
  await dialog.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('modifiée ailleurs')
  await expect(dialog.getByLabel(/Notes internes/)).toHaveValue('Rappeler après réception du matériel. Brouillon à conserver.')
  await expect(dialog.getByRole('combobox', { name: 'Avancement', exact: true })).toHaveValue('contacté')
  await expect(dialog.getByLabel(/Prochaine relance/)).toHaveValue('2030-02-01T10:30')
  const patch = admin.requests.find(request => request.method === 'PATCH')!
  expect(patch.body).toMatchObject({ status: 'contacté', follow_up_at: '2030-02-01T09:30:00.000Z', expected_updated_at: originalVersion })
})

test('Les notes enregistrées et le statut réapparaissent dans la fiche', async ({ page, admin }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Élise Martin' })
  await dialog.getByRole('combobox', { name: 'Avancement', exact: true }).selectOption('en cours')
  await dialog.getByLabel(/Notes internes/).fill('Diagnostic démarré, sauvegarde prévue.')
  await dialog.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('enregistrées')
  await dialog.getByRole('button', { name: 'Fermer', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  await expect(dialog.getByLabel(/Notes internes/)).toHaveValue('Diagnostic démarré, sauvegarde prévue.')
  await expect(dialog.getByRole('combobox', { name: 'Avancement', exact: true })).toHaveValue('en cours')
  expect(admin.tickets.find(ticket => ticket.id === primaryId)?.status).toBe('en cours')
})

test('La planification respecte l’heure de France et la durée choisie', async ({ page, admin }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: 'Ouvrir la demande de Élise Martin', exact: true }).click()
  await page.getByRole('dialog', { name: 'Élise Martin' }).getByRole('button', { name: 'Planifier', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Planifier un rendez-vous' })
  await dialog.getByLabel(/Date et heure de début/).fill('2030-07-01T10:00')
  await dialog.getByRole('combobox', { name: 'Durée prévue', exact: true }).selectOption('120')
  await dialog.getByRole('button', { name: 'Planifier', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  const sent = admin.requests.find(request => request.path === '/api/admin/appointments' && request.method === 'POST')!
  expect(sent.body).toEqual({ ticket_id: primaryId, start_time: '2030-07-01T08:00:00.000Z', end_time: '2030-07-01T10:00:00.000Z' })
})

test('La navigation mobile reste accessible et un modérateur ne voit pas la gestion des accès', async ({ page, admin, isMobile }) => {
  admin.role = 'moderator'
  await openDashboard(page)
  if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu', exact: true }).click()
  const nav = page.getByRole('navigation', { name: 'Administration' })
  await expect(nav.getByRole('link', { name: 'Équipe et accès', exact: true })).toHaveCount(0)
  await nav.getByRole('link', { name: 'Planning', exact: true }).click()
  await expect(page).toHaveURL(/\/planning$/)
  await expect(page.getByRole('heading', { name: 'Votre planning', exact: true })).toBeVisible()
  if (isMobile) await expect(page.locator('dialog.admin-mobile-menu')).not.toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
