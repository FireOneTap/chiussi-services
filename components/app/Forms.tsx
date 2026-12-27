'use client'
import { useState, type FormEvent, type ReactNode } from 'react'
import { methodLabels, methods, type Client, type ClientFile, type Visit } from '@/lib/app/schemas'
import { euros, parseEuros, today } from '@/lib/app/format'
import { api, useLoad, useSend } from './api'
import { Problem } from './Screens'
import type { Go } from './ClientApp'

export const cents = (value: number) => value ? (value / 100).toFixed(2).replace('.', ',').replace(',00', '') : ''
export function Shell({ title, sub, back, children }: { title: string; sub?: string; back: () => void; children: ReactNode }) {
  return <main className="ga-page"><header className="ga-head"><div className="ga-top"><button onClick={back}>Retour</button></div><h1>{title}</h1>{sub && <p>{sub}</p>}</header><div className="ga-body">{children}</div></main>
}
export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T | ''; onChange: (value: T) => void }) {
  return <><h2>{label}</h2><div className="ga-chips" role="group" aria-label={label}>{options.map(([key, text]) => <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}</div></>
}
export function useFile(id: string) { return useLoad<ClientFile>('clients/' + id) }

export function ClientForm({ id, go }: { id?: string; go: Go }) { return id ? <EditClient id={id} go={go} /> : <ClientFields go={go} /> }
function EditClient({ id, go }: { id: string; go: Go }) {
  const { data, error, reload } = useFile(id)
  return data ? <ClientFields client={data.client} go={go} /> : <Shell title="Modifier la fiche" back={() => go('client/' + id)}><Problem error={error} retry={reload} /></Shell>
}
function ClientFields({ client, go }: { client?: Client; go: Go }) {
  const { busy, error, setError, send } = useSend()
  const back = client ? 'client/' + client.id : 'clients'
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) || '').trim()
    // Un forfait se saisit en heures : 2,5 h = 150 min.
    const minutes = (name: string) => { const value = text(name).replace(',', '.'); return value === '' ? null : /^\d+(\.\d+)?$/.test(value) ? Math.round(Number(value) * 60) : NaN }
    const total = minutes('total'), left = minutes('left') ?? total
    if (Number.isNaN(total) || Number.isNaN(left)) { setError('Écrivez le forfait en heures, par exemple 2,5.'); return }
    if (total === null && left !== null) { setError('Indiquez le total du forfait, ou effacez le temps restant.'); return }
    void send(async () => {
      const changes = { ref: text('ref').toUpperCase() || null, name: text('name'), phone: text('phone'), email: text('email'), address: text('address'), city: text('city'), ask: text('ask'), plan_total_minutes: total, plan_left_minutes: left }
      const saved = client ? await api<Client>('clients/' + client.id, 'PATCH', { changes, expected: client.updated_at }) : await api<Client>('clients', 'POST', { changes })
      go('client/' + saved.id, 'Fiche enregistrée')
    })
  }
  const hours = (value?: number | null) => value === null || value === undefined ? '' : String(Math.round(value / 60 * 10000) / 10000).replace('.', ',')
  return <Shell title={client ? 'Modifier la fiche' : 'Nouveau client'} sub={client?.name} back={() => go(back)}><form onSubmit={submit}>
    <label className="ga-field">Nom<input name="name" required maxLength={120} defaultValue={client?.name} autoComplete="off" /></label>
    <label className="ga-field">Téléphone<input name="phone" type="tel" maxLength={30} defaultValue={client?.phone} autoComplete="off" /></label>
    <label className="ga-field">Adresse<input name="address" maxLength={200} defaultValue={client?.address} autoComplete="off" /></label>
    <label className="ga-field">Commune<input name="city" maxLength={100} defaultValue={client?.city} autoComplete="off" /></label>
    <label className="ga-field">E-mail<input name="email" type="email" maxLength={254} defaultValue={client?.email} autoComplete="off" /></label>
    <label className="ga-field">À lui demander<textarea name="ask" rows={2} maxLength={500} defaultValue={client?.ask} /></label>
    <div className="ga-two"><label className="ga-field">Forfait, en heures<input name="total" inputMode="decimal" defaultValue={hours(client?.plan_total_minutes)} /></label><label className="ga-field">Heures restantes<input name="left" inputMode="decimal" defaultValue={hours(client?.plan_left_minutes)} /></label></div>
    <label className="ga-field">Numéro du registre<input name="ref" maxLength={10} placeholder="CLI-017" defaultValue={client?.ref || ''} autoComplete="off" /></label>
    {error && <p className="ga-error" role="alert">{error}</p>}<button className="ga-big" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></form></Shell>
}

export function VisitForm({ id, visitId, go }: { id: string; visitId: string; go: Go }) {
  const { data, error, reload } = useFile(id)
  const visit = data?.visits.find(item => item.id === visitId)
  const title = visitId ? 'Modifier la visite' : 'Prévoir une visite'
  if (!data) return <Shell title={title} back={() => go('client/' + id)}><Problem error={error} retry={reload} /></Shell>
  if (visitId && visit?.status !== 'prevue') return <Shell title={title} back={() => go('client/' + id)}><p className="ga-empty">Cette visite est déjà terminée ou annulée.</p></Shell>
  return <VisitFields client={data.client} visit={visit} title={title} go={go} />
}
function VisitFields({ client, visit, title, go }: { client: Client; visit?: Visit; title: string; go: Go }) {
  const { busy, error, setError, send } = useSend()
  const [asking, setAsking] = useState(false)
  const save = (form: HTMLFormElement, cancel: boolean) => {
    const data = new FormData(form), text = (name: string) => String(data.get(name) || '').trim()
    const price = text('price') ? parseEuros(text('price')) : 0
    if (price === null) { setError('Écrivez le prix en euros, par exemple 55 ou 40,50.'); return }
    const lines = text('tasks').split('\n').map(line => line.trim()).filter(Boolean)
    void send(async () => {
      const body = { day: text('day'), time: text('time'), changes: { subject: text('subject'), bring: text('bring'), price_cents: price,
        tasks: lines.map(line => ({ t: line, done: visit?.tasks.find(task => task.t === line)?.done || false })), ...(cancel ? { status: 'annulee' } : {}) } }
      if (visit) await api('visits/' + visit.id, 'PATCH', { ...body, expected: visit.updated_at }); else await api(`clients/${client.id}/visits`, 'POST', body)
      go('client/' + client.id, cancel ? 'Visite annulée' : 'Visite enregistrée')
    })
  }
  return <Shell title={title} sub={client.name} back={() => go('client/' + client.id)}><form onSubmit={event => { event.preventDefault(); save(event.currentTarget, false) }}>
    <div className="ga-two"><label className="ga-field">Date<input name="day" type="date" required defaultValue={visit?.day || today()} /></label><label className="ga-field">Heure<input name="time" type="time" required defaultValue={visit?.time || '14:00'} /></label></div>
    <label className="ga-field">Objet<input name="subject" required maxLength={200} defaultValue={visit?.subject} autoComplete="off" /></label>
    <label className="ga-field">À faire, une tâche par ligne<textarea name="tasks" rows={4} defaultValue={visit?.tasks.map(task => task.t).join('\n')} /></label>
    <label className="ga-field">À emporter<input name="bring" maxLength={500} defaultValue={visit?.bring} autoComplete="off" /></label>
    <label className="ga-field">Prix en euros<input name="price" inputMode="decimal" defaultValue={cents(visit?.price_cents || 0)} /></label><p className="ga-hint">Laissez vide si le prix n’est pas encore fixé.</p>
    {error && <p className="ga-error" role="alert">{error}</p>}<button className="ga-big" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    {visit && (asking ? <div className="ga-card w"><p>Annuler cette visite ? Elle restera dans l’historique.</p><div className="ga-acts"><button type="button" className="ga-ghost" onClick={() => setAsking(false)}>Non, la garder</button><button type="button" className="ga-ghost" disabled={busy} onClick={event => save(event.currentTarget.form!, true)}>Oui, annuler</button></div></div>
      : <button type="button" className="ga-link" onClick={() => setAsking(true)}>Annuler cette visite</button>)}
  </form></Shell>
}

export function PaymentForm({ id, go }: { id: string; go: Go }) {
  const { data, error, reload } = useFile(id)
  return <Shell title="Noter un paiement" sub={data?.client.name} back={() => go('client/' + id)}>{data ? <PaymentFields client={data.client} go={go} /> : <Problem error={error} retry={reload} />}</Shell>
}
function PaymentFields({ client, go }: { client: Client; go: Go }) {
  const { busy, error, setError, send } = useSend()
  const [key] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState(cents(client.due_cents))
  const [method, setMethod] = useState<(typeof methods)[number] | ''>('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = parseEuros(amount)
    if (!value) { setError('Écrivez le montant reçu, par exemple 55 ou 40,50.'); return }
    if (!method) { setError('Choisissez le moyen de paiement.'); return }
    void send(async () => { await api(`clients/${client.id}/payments`, 'POST', { key, amount_cents: value, method }); go('client/' + client.id, `Paiement noté : ${euros(value)}`) })
  }
  return <form onSubmit={submit}><p className="ga-hint" style={{ marginTop: 18 }}>Reste à encaisser : {euros(client.due_cents)}</p>
    <label className="ga-field">Montant reçu en euros<input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></label>
    <Chips label="Moyen de paiement" options={methods.map(item => [item, methodLabels[item]])} value={method} onChange={setMethod} />
    {error && <p className="ga-error" role="alert">{error}</p>}<button className="ga-big" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le paiement'}</button></form>
}
