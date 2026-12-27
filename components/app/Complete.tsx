'use client'
import { useState, type FormEvent } from 'react'
import { methodLabels, methods, type Client, type Visit } from '@/lib/app/schemas'
import { duration, euros, parseEuros } from '@/lib/app/format'
import { api, useSend } from './api'
import { cents, Chips, Shell, useFile } from './Forms'
import { Problem } from './Screens'
import type { Go } from './ClientApp'

type Pay = (typeof methods)[number] | 'rien' | 'forfait'
export function Complete({ id, visitId, go }: { id: string; visitId: string; go: Go }) {
  const { data, error, reload } = useFile(id)
  const visit = data?.visits.find(item => item.id === visitId)
  return <Shell title="Visite terminée" sub={data && [data.client.name, visit?.subject].filter(Boolean).join(', ')} back={() => go('client/' + id)}>
    {!data ? <Problem error={error} retry={reload} /> : visit?.status === 'prevue' ? <Fields client={data.client} visit={visit} go={go} /> : <p className="ga-empty">Cette visite est déjà terminée ou annulée.</p>}
  </Shell>
}
function Fields({ client, visit, go }: { client: Client; visit: Visit; go: Go }) {
  const { busy, error, setError, send } = useSend()
  const [key] = useState(() => crypto.randomUUID())
  const [tasks, setTasks] = useState(visit.tasks)
  const [minutes, setMinutes] = useState('')
  const [pay, setPay] = useState<Pay | ''>('')
  const [price, setPrice] = useState(cents(visit.price_cents))
  const [amount, setAmount] = useState(cents(visit.price_cents))
  const [note, setNote] = useState(visit.note)
  const plan = client.plan_left_minutes
  const options: [Pay, string][] = [...methods.map(item => [item, methodLabels[item]] as [Pay, string]), ['rien', 'Rien reçu']]
  if (plan !== null) options.push(['forfait', 'Forfait'])
  const received = pay !== '' && pay !== 'rien' && pay !== 'forfait'
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const time = /^\d{1,4}$/.test(minutes.trim()) ? Number(minutes) : 0
    const total = price.trim() ? parseEuros(price) : 0, got = parseEuros(amount)
    if (time < 1 || time > 1440) { setError('Indiquez la durée de la visite.'); return }
    if (!pay) { setError('Indiquez le paiement, même si vous n’avez rien reçu.'); return }
    if (pay === 'forfait' && plan !== null && time > plan) { setError(`Il ne reste que ${duration(plan)} sur ce forfait.`); return }
    if (pay !== 'forfait' && total === null) { setError('Écrivez le prix en euros, par exemple 55 ou 40,50.'); return }
    if (received && !got) { setError('Écrivez le montant reçu, ou choisissez « Rien reçu ».'); return }
    void send(async () => {
      await api(`visits/${visit.id}/complete`, 'POST', { expected: visit.updated_at, key, minutes: time, tasks, note, on_plan: pay === 'forfait', price_cents: pay === 'forfait' ? 0 : total, payment: received ? { amount_cents: got, method: pay } : null })
      go('client/' + client.id, 'Visite enregistrée')
    })
  }
  return <form onSubmit={submit}>
    {!!tasks.length && <><h2>Ce que j’ai fait</h2>{tasks.map((task, index) => <label className="ga-check" key={index}><input type="checkbox" checked={task.done} onChange={event => setTasks(tasks.map((item, position) => position === index ? { ...item, done: event.target.checked } : item))} /><span>{task.t}</span></label>)}</>}
    <Chips label="Durée" options={['30', '45', '60', '90', '120', '150'].map(value => [value, duration(Number(value))])} value={minutes} onChange={setMinutes} />
    <label className="ga-field">Autre durée, en minutes<input inputMode="numeric" value={minutes} onChange={event => setMinutes(event.target.value)} /></label>
    <Chips label="Paiement" options={options} value={pay} onChange={setPay} />
    {pay === 'forfait' && plan !== null ? <p className="ga-hint">Il reste {duration(plan)} sur le forfait. Le temps de la visite sera retiré.</p> : <label className="ga-field">Prix de la visite en euros<input inputMode="decimal" value={price} onChange={event => setPrice(event.target.value)} /></label>}
    {received && <label className="ga-field">Montant reçu en euros<input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></label>}
    {pay === 'rien' && !!parseEuros(price) && <p className="ga-hint">{euros(parseEuros(price)!)} resteront à encaisser.</p>}
    <label className="ga-field">Note pour la suite<textarea rows={3} maxLength={2000} value={note} onChange={event => setNote(event.target.value)} /></label><p className="ga-hint">N’écrivez jamais de code ni de mot de passe ici.</p>
    {error && <p className="ga-error" role="alert">{error}</p>}<button className="ga-big" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer la visite'}</button></form>
}
