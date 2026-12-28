'use client'
import { useState } from 'react'
import { methodLabels, methods, type Backup, type Month, type Upcoming } from '@/lib/app/schemas'
import { dayLabel, euros, hour, monthLabel, shiftMonth, today } from '@/lib/app/format'
import { messageChoices, smsLink } from '@/lib/app/messages'
import { backupPage } from '@/lib/app/backup'
import { api, useLoad, useSend } from './api'
import { Chips, Shell, useFile } from './Forms'
import { Problem } from './Screens'
import type { Go } from './ClientApp'

export function UpcomingScreen({ go }: { go: Go }) {
  const { data, error, reload } = useLoad<Upcoming>('upcoming')
  const now = today()
  const late = data?.visits.filter(visit => visit.day < now) || [], next = data?.visits.filter(visit => visit.day >= now) || []
  const row = (visit: Upcoming['visits'][number]) => <button key={visit.id} className="ga-row" onClick={() => go('client/' + visit.client_id)}>
    <time>{hour(visit.time)}</time><span><strong>{visit.client.name}</strong><small>{[visit.subject, visit.client.city].filter(Boolean).join(', ')}</small></span>{visit.price_cents > 0 ? <span className="ga-tag">{euros(visit.price_cents)}</span> : null}</button>
  const days = (visits: Upcoming['visits']) => [...new Set(visits.map(visit => visit.day))].map(day => <section key={day}><h3>{day === now ? 'Aujourd’hui' : dayLabel(day)}</h3>{visits.filter(visit => visit.day === day).map(row)}</section>)
  const total = data?.owed.reduce((sum, client) => sum + client.owed_cents, 0) || 0
  return <main className="ga-page"><header className="ga-head"><h1>À venir</h1>{data && <p>{next.length ? `${next.length} ${next.length > 1 ? 'visites prévues' : 'visite prévue'}` : 'Aucune visite prévue.'}</p>}</header>
    <div className="ga-body">
      {(!data || error) && <Problem error={error} retry={reload} />}
      {!!late.length && <><h2>À terminer ou à annuler</h2><p className="ga-hint">La date est passée, mais la visite est encore prévue.</p>{days(late)}</>}
      {!!next.length && <><h2>Prochaines visites</h2>{days(next)}</>}
      {data && <><h2>Pas encore payé</h2>{data.owed.length ? <><p className="ga-hint">{euros(total)} pour des visites déjà terminées.</p>{data.owed.map(client => <button key={client.id} className="ga-row two" onClick={() => go('client/' + client.id)}>
        <span><strong>{client.name}</strong><small>{client.city}</small></span><span className="ga-tag w">{euros(client.owed_cents)}</span></button>)}</> : <p className="ga-empty">Toutes les visites terminées sont payées.</p>}</>}
    </div></main>
}
export function MonthScreen({ month, go }: { month?: string; go: Go }) {
  const now = today().slice(0, 7), current = month || now
  const { data, error, reload } = useLoad<Month>('month?month=' + current)
  return <main className="ga-page"><header className="ga-head">
    <div className="ga-top"><button onClick={() => go('mois/' + shiftMonth(current, -1))}>Mois précédent</button>{current < now && <button onClick={() => go('mois/' + shiftMonth(current, 1))}>Mois suivant</button>}</div>
    <h1>{monthLabel(current)}</h1>{data && <div className="ga-next"><p>Total reçu</p><b>{euros(data.received_cents)}</b></div>}</header>
    <div className="ga-body">
      {(!data || error) && <Problem error={error} retry={reload} />}
      {data && <>
        {!!data.payments.length && <><h2>Par moyen de paiement</h2><ul>{methods.filter(method => data.methods[method]).map(method => <li className="ga-line ga-pair" key={method}><span>{methodLabels[method]}</span><strong>{euros(data.methods[method]!)}</strong></li>)}</ul></>}
        <h2>Paiements reçus</h2>{data.payments.length ? data.payments.map(payment => <button key={payment.id} className="ga-row two" onClick={() => go('client/' + payment.client_id)}>
          <span><strong>{payment.client_name}</strong><small>{dayLabel(payment.day, true)} · {methodLabels[payment.method]}</small></span><strong>{euros(payment.amount_cents)}</strong></button>) : <p className="ga-empty">Aucun paiement noté ce mois-ci.</p>}
        <p className="ga-hint" style={{ marginTop: 14 }}>Ce total compte seulement les paiements notés dans l’application, à la date où vous les avez notés.</p></>}
      <Download />
    </div></main>
}
function Download() {
  const { busy, error, send } = useSend()
  const [done, setDone] = useState('')
  const start = () => { setDone(''); void send(async () => {
    const data = await api<Backup>('export')
    const url = URL.createObjectURL(new Blob([backupPage(data)], { type: 'text/html;charset=utf-8' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `chiussi-gestion-${today()}.html` })
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000)
    setDone(`Copie préparée : ${data.clients.length} clients, ${data.visits.length} visites. Vérifiez qu’elle est dans vos téléchargements.`)
  }) }
  return <section><h2>Mes données</h2><p className="ga-hint">Une copie des clients, visites et paiements. Elle contient des informations privées : gardez-la pour vous.</p>
    {error && <p className="ga-error" role="alert">{error}</p>}{done && <p role="status" style={{ marginTop: 12 }}>{done}</p>}
    <button className="ga-ghost" style={{ marginTop: 14, width: '100%' }} disabled={busy} onClick={start}>{busy ? 'Préparation…' : 'Télécharger mes données'}</button></section>
}
export function MessageScreen({ id, go }: { id: string; go: Go }) {
  const { data, error, reload } = useFile(id)
  return <Shell title="Écrire un message" sub={data?.client.name} back={() => go('client/' + id)}>
    {!data ? <Problem error={error} retry={reload} /> : data.client.phone ? <MessageFields phone={data.client.phone} choices={messageChoices(data)} /> : <p className="ga-empty">Ajoutez d’abord le téléphone de ce client.</p>}</Shell>
}
function MessageFields({ phone, choices }: { phone: string; choices: [string, string, string][] }) {
  const [kind, setKind] = useState(choices[0][0])
  const [body, setBody] = useState(choices[0][2])
  return <><Chips label="Quel message ?" options={choices.map(([key, label]) => [key, label])} value={kind} onChange={key => { setKind(key); setBody(choices.find(choice => choice[0] === key)![2]) }} />
    <label className="ga-field">Texte à relire<textarea rows={7} maxLength={1000} value={body} onChange={event => setBody(event.target.value)} /></label>
    <a className="ga-big ga-center" href={smsLink(phone, body)}>Ouvrir dans mes SMS</a><p className="ga-hint" style={{ marginTop: 10 }}>Rien ne part tout seul : vous appuyez sur Envoyer dans vos SMS.</p></>
}
