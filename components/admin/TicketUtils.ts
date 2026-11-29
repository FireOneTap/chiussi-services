export interface Ticket {
  id: string
  full_name: string
  email: string
  phone: string
  city: string
  description: string
  service_type: string
  status: string
  created_at: string
  updated_at?: string
  internal_notes?: string
  follow_up_at?: string | null
  deleted_at?: string | null
  appointment_count?: number
}

export const ticketStatuses = ['nouveau', 'contacté', 'planifié', 'en cours', 'terminé', 'annulé'] as const
export const serviceTypes = ['Particulier', 'Professionnel', 'Administratif'] as const
export const statusLabels: Record<string, string> = {
  nouveau: 'Nouvelle demande', contacté: 'Contact établi', planifié: 'Planifiée',
  'en cours': 'En cours', terminé: 'Terminée', annulé: 'Annulée',
}

export function searchText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function ticketDate(value: string, withTime = false) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date indisponible'
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

export function isOpenTicket(ticket: Ticket) {
  return !ticket.deleted_at && !['terminé', 'annulé'].includes(ticket.status)
}

export function needsFollowUp(ticket: Ticket, now = Date.now()) {
  return isOpenTicket(ticket) && !!ticket.follow_up_at && Date.parse(ticket.follow_up_at) <= now
}

export function frenchDateTime(value: string | Date) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const part = (type: string) => parts.find(item => item.type === type)?.value || ''
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

// Interpret the wall-clock value in France, independently of the browser's timezone.
export function frenchDateTimeToISO(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Choisissez une date et une heure valides.')
  const [, year, month, day, hour, minute] = match.map(Number)
  const requested = Date.UTC(year, month - 1, day, hour, minute)
  let candidate = requested
  for (let index = 0; index < 4; index += 1) {
    const represented = frenchDateTime(new Date(candidate))
    const representedUTC = Date.parse(`${represented}:00Z`)
    candidate += requested - representedUTC
  }
  if (frenchDateTime(new Date(candidate)) !== value) {
    throw new Error('Cette heure n’existe pas en France lors du changement d’heure. Choisissez un autre horaire.')
  }
  return new Date(candidate).toISOString()
}

export function ticketCSV(tickets: Ticket[]) {
  const cell = (value: string) => {
    // Quoting alone does not prevent spreadsheets from evaluating formulas.
    const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value
    return `"${safe.replace(/"/g, '""')}"`
  }
  const rows = [
    ['Client', 'Téléphone', 'Email', 'Commune', 'Type', 'Statut', 'Demande reçue', 'Relance'],
    ...tickets.map(ticket => [ticket.full_name, ticket.phone, ticket.email, ticket.city,
      ticket.service_type, statusLabels[ticket.status] || ticket.status, ticketDate(ticket.created_at, true),
      ticket.follow_up_at ? ticketDate(ticket.follow_up_at, true) : '']),
  ]
  return '\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n')
}
