import { methodLabels, type Backup } from './schemas'
import { dayLabel, duration, euros, today } from './format'

const safe = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const statuses = { prevue: 'Prévue', terminee: 'Terminée', annulee: 'Annulée' }
const table = (title: string, heads: string[], rows: unknown[][]) => `<h2>${title} (${rows.length})</h2><table><tr>${heads.map(head => `<th>${head}</th>`).join('')}</tr>${rows.map(row => `<tr>${row.map(cell => `<td>${safe(cell)}</td>`).join('')}</tr>`).join('')}</table>`
/** Un seul fichier : lisible dans un navigateur, avec les données exactes à la fin pour pouvoir tout remettre en place. */
export function backupPage(data: Backup) {
  const names = new Map(data.clients.map(client => [client.id, client.name]))
  const when = (value: string) => { const date = new Date(value); return `${dayLabel(today(date), true)}, ${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }).format(date)}` }
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Copie Chiussi Gestion</title>
<style>body{font:15px/1.4 system-ui,sans-serif;margin:20px;color:#102938}table{border-collapse:collapse}td,th{border:1px solid #bbc8cc;padding:6px 8px;text-align:left;vertical-align:top;white-space:pre-line}</style>
<h1>Copie de mes données</h1><p>Faite le ${safe(when(data.exported_at))}. Ce fichier contient des informations privées sur les clients : ne le partagez pas.</p>
${table('Clients', ['Numéro', 'Nom', 'Téléphone', 'E-mail', 'Adresse', 'Commune', 'À demander', 'Forfait restant'], data.clients.map(c => [c.ref, c.name, c.phone, c.email, c.address, c.city, c.ask, c.plan_left_minutes === null ? '' : `${duration(c.plan_left_minutes)} sur ${duration(c.plan_total_minutes!)}`]))}
${table('Visites', ['Date', 'Client', 'Objet', 'État', 'Tâches', 'Durée', 'Prix', 'Note'], data.visits.map(v => [when(v.start_at), names.get(v.client_id), v.subject, statuses[v.status], v.tasks.map(task => (task.done ? 'Fait : ' : 'À faire : ') + task.t).join('\n'), v.minutes && duration(v.minutes), v.on_plan ? 'Forfait' : euros(v.price_cents), v.note]))}
${table('Paiements', ['Date', 'Client', 'Montant', 'Moyen', 'État'], data.payments.map(p => [when(p.received_at), names.get(p.client_id), euros(p.amount_cents), methodLabels[p.method], p.cancelled_at ? 'Annulé' : 'Reçu']))}
<script type="application/json" id="donnees">${JSON.stringify(data).replace(/</g, '\\u003c')}</script></html>`
}
