import { describe, expect, it } from 'vitest'
import { frenchDateTime, frenchDateTimeToISO, isOpenTicket, needsFollowUp, searchText, ticketCSV, type Ticket } from '../../components/admin/TicketUtils'

const ticket: Ticket = {
  id: 'ticket', full_name: 'Émilie Martin', email: 'emilie@example.test', phone: '+33600000000',
  city: 'La Garde-Freinet', description: 'Connexion Wi-Fi instable', service_type: 'Particulier',
  status: 'nouveau', created_at: '2026-10-05T10:00:00.000Z', follow_up_at: '2026-10-06T10:00:00.000Z',
}

describe('Dates d’intervention en France', () => {
  it('conserve l’heure de France été et hiver, quelle que soit la zone du navigateur', () => {
    expect(frenchDateTimeToISO('2026-07-06T09:00')).toBe('2026-07-06T07:00:00.000Z')
    expect(frenchDateTimeToISO('2026-12-06T09:00')).toBe('2026-12-06T08:00:00.000Z')
    expect(frenchDateTime('2026-12-06T08:00:00Z')).toBe('2026-12-06T09:00')
  })
  it('refuse les heures inexistantes du changement d’heure et les dates invalides', () => {
    expect(() => frenchDateTimeToISO('2026-03-29T02:30')).toThrow('Cette heure n’existe pas')
    expect(() => frenchDateTimeToISO('2026-02-31T09:00')).toThrow()
    expect(() => frenchDateTimeToISO('invalide')).toThrow()
  })
  it('ne signale pas comme en retard les demandes terminées ou annulées', () => {
    const now = Date.parse('2026-10-07T10:00:00Z')
    expect(needsFollowUp(ticket, now)).toBe(true)
    expect(needsFollowUp({ ...ticket, status: 'terminé' }, now)).toBe(false)
    expect(needsFollowUp({ ...ticket, status: 'annulé' }, now)).toBe(false)
    expect(needsFollowUp(ticket, Date.parse('2026-10-05T10:00:00Z'))).toBe(false)
  })
  it('exclut de la planification et des relances les demandes dans la corbeille', () => {
    const deleted = { ...ticket, deleted_at: '2026-10-07T08:00:00Z' }
    expect(isOpenTicket(deleted)).toBe(false)
    expect(needsFollowUp(deleted, Date.parse('2026-10-07T10:00:00Z'))).toBe(false)
    expect(isOpenTicket({ ...deleted, deleted_at: null })).toBe(true)
  })
})

describe('Recherche et export de demandes', () => {
  it('cherche sans accents et sans différence de casse', () => {
    expect(searchText(' ÉMILIE à Grimaud ')).toBe('emilie a grimaud')
  })
  it('neutralise les formules dans un tableur, y compris avec espaces et retours', () => {
    const csv = ticketCSV([{ ...ticket, full_name: ' \t=HYPERLINK("url")', city: '+Commune', email: '@client' }])
    expect(csv).toContain('"\' \t=HYPERLINK(""url"")"')
    expect(csv).toContain('"\'+33600000000"')
    expect(csv).toContain('"\'+Commune"')
    expect(csv).toContain('"\'@client"')
    expect(csv).not.toContain('Connexion Wi-Fi instable')
  })
})
