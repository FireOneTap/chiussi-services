import { test as base, expect } from '@playwright/test'

const appointmentId = '624702c3-fda6-4858-a43d-a1dac726c722'
const ticketId = '3a1bda50-352b-4f53-a460-57a9e1669725'
const contact = { full_name: 'Camille Planning', city: 'Cogolin', phone: '0600000000',
  email: 'calendar-ui@example.invalid', service_type: 'Particulier', description: 'Installation d’un ordinateur.' }
type Appointment = typeof contact & { id: string; title: string; start_time: string; end_time: string;
  status: string; ticket_id: string; tickets: typeof contact }
type CalendarFixture = { appointments: Appointment[]; mutations: { method: string; body: Record<string, unknown> }[] }

// No administrator write in this suite reaches a real API. The cookie only passes
// the middleware redirect; authentication and every API response are local fixtures.
const test = base.extend<{ calendar: CalendarFixture }>({
  calendar: async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL || 'http://localhost:3000')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) throw new Error('Calendar UI fixtures require a local test server.')
    const start = new Date()
    start.setUTCHours(10, 0, 0, 0)
    const state: CalendarFixture = { mutations: [], appointments: [{ ...contact, id: appointmentId,
      title: contact.full_name, start_time: start.toISOString(), end_time: new Date(start.getTime() + 3600000).toISOString(),
      status: 'prevu', ticket_id: ticketId, tickets: { ...contact } }] }
    const unexpected: string[] = []
    await context.addCookies([{ name: 'sb-access-token', value: 'calendar-fixture-not-a-token', url: origin.origin, httpOnly: true, sameSite: 'Lax' }])
    await context.route(/https:\/\/[^/]+\.supabase\.co\//, async route => {
      unexpected.push('Unexpected direct Supabase request')
      await route.abort()
    })
    await context.route('**/api/**', async route => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const method = request.method()
      if (path === '/api/auth/me' && method === 'GET') {
        await route.fulfill({ json: { authenticated: true, user: { id: ticketId, email: 'admin-calendar@example.invalid', role: 'admin' },
          permissions: ['view:admin', 'read:tickets', 'manage:appointments', 'manage:users'], expiresAt: Date.now() + 3600000 } })
      } else if (path === '/api/auth/refresh' && method === 'POST') {
        await route.fulfill({ json: { success: true } })
      } else if (path === '/api/admin/appointments' && method === 'GET') {
        await route.fulfill({ json: { appointments: state.appointments } })
      } else if (path === `/api/admin/appointments/${appointmentId}` && ['PATCH', 'DELETE'].includes(method)) {
        const body = (request.postDataJSON() || {}) as Record<string, unknown>
        state.mutations.push({ method, body })
        if (method === 'DELETE') state.appointments = []
        else {
          state.appointments[0] = { ...state.appointments[0], ...body }
          if (typeof body.description === 'string') state.appointments[0].tickets.description = body.description
        }
        await route.fulfill({ json: { success: true } })
      } else {
        unexpected.push(`${method} ${path}`)
        await route.fulfill({ status: 503, json: { error: 'This API is not part of the local calendar fixture.' } })
      }
    })
    await use(state)
    expect(unexpected, 'All calendar APIs must be mocked; no data service may be contacted.').toEqual([])
  },
})

// The existing calendar explicitly displays the device timezone. Make that
// contract deterministic while the separate new-appointment editor uses France.
test.use({ timezoneId: 'Europe/Paris' })

test('Le planning permet de modifier, terminer, exporter et supprimer un rendez-vous', async ({ page, calendar }) => {
  await page.goto('/planning')
  await expect(page.getByRole('heading', { name: 'Votre planning', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Liste', exact: true }).click()
  const appointment = page.getByRole('button', { name: /Camille Planning/ })
  await expect(appointment).toContainText('Prévu')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await appointment.click()
  const dialog = page.getByRole('dialog', { name: 'Camille Planning', exact: true })
  await expect(dialog.getByRole('link', { name: 'Appeler', exact: true })).toHaveAttribute('href', 'tel:0600000000')
  await expect(dialog.getByRole('link', { name: 'E-mail', exact: true })).toHaveAttribute('href', 'mailto:calendar-ui@example.invalid')
  await dialog.getByLabel('Début', { exact: true }).fill('2030-07-01T10:00')
  await dialog.getByLabel('Fin', { exact: true }).fill('2030-07-01T09:00')
  await dialog.getByRole('button', { name: 'Enregistrer les horaires', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('Choisissez une fin après le début')
  expect(calendar.mutations).toHaveLength(0)
  await dialog.getByLabel('Fin', { exact: true }).fill('2030-07-01T11:30')
  await dialog.getByRole('button', { name: 'Enregistrer les horaires', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  expect(calendar.mutations[0]).toEqual({ method: 'PATCH', body: { start_time: '2030-07-01T08:00:00.000Z', end_time: '2030-07-01T09:30:00.000Z' } })
  await expect(appointment).toContainText('10:00')
  await appointment.click()
  await expect(dialog.getByLabel('Début', { exact: true })).toHaveValue('2030-07-01T10:00')
  await dialog.getByRole('textbox', { name: 'Description de la demande', exact: true }).fill('Installer l’ordinateur et configurer la sauvegarde.')
  await dialog.getByRole('button', { name: 'Enregistrer la description', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await appointment.click()
  await expect(dialog.getByRole('textbox', { name: 'Description de la demande', exact: true })).toHaveValue('Installer l’ordinateur et configurer la sauvegarde.')
  await dialog.getByRole('button', { name: 'Terminer l’intervention', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await expect(appointment).toContainText('Terminé')
  expect(calendar.appointments[0].status).toBe('termine')
  await appointment.click()
  await expect(dialog.getByRole('button', { name: 'Remettre en prévu', exact: true })).toBeVisible()
  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Ajouter à mon agenda', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe(`rendez-vous-${appointmentId}.ics`)
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  const content = Buffer.concat(chunks).toString('utf8').replace(/\r\n /g, '')
  expect(content).toContain('BEGIN:VCALENDAR\r\n')
  expect(content).toContain(`UID:${appointmentId}@chiussi-services.vercel.app`)
  expect(content).toContain('DTSTART:20300701T080000Z')
  expect(content).toContain('DTEND:20300701T093000Z')
  expect(content).toContain('SUMMARY:Camille Planning')
  expect(content).toContain('DESCRIPTION:Installer l’ordinateur et configurer la sauvegarde.')
  expect(calendar.mutations).toHaveLength(3)
  page.once('dialog', prompt => { expect(prompt.message()).toContain('La demande du client sera conservée'); void prompt.dismiss() })
  await dialog.getByRole('button', { name: 'Supprimer le rendez-vous', exact: true }).click()
  await expect(dialog).toBeVisible()
  expect(calendar.mutations).toHaveLength(3)
  page.once('dialog', prompt => { void prompt.accept() })
  await dialog.getByRole('button', { name: 'Supprimer le rendez-vous', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('status')).toContainText('La demande du client est conservée')
  await expect(page.getByRole('heading', { name: 'Une semaine sans rendez-vous', exact: true })).toBeVisible()
  expect(calendar.mutations.at(-1)).toEqual({ method: 'DELETE', body: {} })
  expect(calendar.appointments).toHaveLength(0)
})
