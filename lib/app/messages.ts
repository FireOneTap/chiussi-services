import type { ClientFile, Visit } from './schemas'
import { dayLabel, euros, hour, today } from './format'

const sign = '\nAlexis, Chiussi Services'
const plain = (value: string) => value.replace(/\s/g, ' ')
/** Ce que le client doit pour des visites terminées. Une visite seulement prévue ne se réclame pas. */
export const owed = ({ visits, payments }: Pick<ClientFile, 'visits' | 'payments'>) => Math.max(0,
  visits.reduce((sum, visit) => sum + (visit.status === 'terminee' ? visit.price_cents : 0), 0) - payments.reduce((sum, payment) => sum + payment.amount_cents, 0))
export const nextVisit = (visits: Visit[], day = today()) => visits.filter(visit => visit.status === 'prevue' && visit.day >= day)
  .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0] as Visit | undefined
/** Seuls les messages qui ont un sens pour ce client sont proposés. */
export function messageChoices(file: ClientFile, day = today()): [string, string, string][] {
  const visit = nextVisit(file.visits, day), rest = owed(file), choices: [string, string, string][] = []
  if (visit) choices.push(['confirmer', 'Confirmer le rendez-vous', `Bonjour, je vous confirme notre rendez-vous du ${dayLabel(visit.day).toLowerCase()} à ${hour(visit.time)}. À bientôt.${sign}`])
  if (visit?.day === day) choices.push(['retard', 'Prévenir d’un retard', `Bonjour, j’aurai environ 15 minutes de retard pour notre rendez-vous de ${hour(visit.time)}. Désolé, à tout à l’heure.${sign}`])
  if (rest > 0) choices.push(['paiement', 'Rappeler un paiement', `Bonjour, sauf erreur de ma part, il reste ${plain(euros(rest))} à régler pour mon intervention. Merci d’avance et bonne journée.${sign}`])
  return [...choices, ['libre', 'Message libre', `Bonjour, ${sign}`]]
}
export const smsLink = (phone: string, body: string) => `sms:${phone}?body=${encodeURIComponent(body)}`
