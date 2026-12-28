'use client'
import { useState } from 'react'
import type { Client, ClientFile, Day, Visit } from '@/lib/app/schemas'
import { methodLabels } from '@/lib/app/schemas'
import { dayLabel, duration, euros, hour, phoneLabel, shiftDay, today } from '@/lib/app/format'
import { api, useLoad, useSend } from './api'
import type { Go } from './ClientApp'

export function Problem({ error, retry }: { error?: string; retry: () => void }) {
  return error ? <div role="alert"><p className="ga-error">{error}</p><button className="ga-link" onClick={retry}>Réessayer</button></div> : <p className="ga-empty" role="status">Chargement…</p>
}
function Contact({ client, go }: { client: Client; go: Go }) {
  const place = [client.address, client.city].filter(Boolean).join(', ')
  if (!client.phone && !place) return null
  return <div className="ga-acts">
    {client.phone && <a className="ga-ghost" href={'tel:' + client.phone}>Appeler</a>}
    {place && <a className="ga-ghost" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place)} target="_blank" rel="noopener noreferrer">Itinéraire</a>}
    {client.phone && <button className="ga-ghost" onClick={() => go(`client/${client.id}/message`)}>Message</button>}
  </div>
}
function Tag({ visit, client }: { visit: Visit; client: Client }) {
  if (visit.status === 'terminee') return <span className="ga-tag k">Terminé</span>
  if (client.due_cents > 0) return <span className="ga-tag w">{euros(client.due_cents)}</span>
  return client.plan_left_minutes !== null ? <span className="ga-tag">Forfait</span> : null
}
export function DayScreen({ day, go, logout }: { day?: string; go: Go; logout: () => void }) {
  const current = day || today()
  const { data, error, reload } = useLoad<Day>('day?day=' + current)
  const next = data?.visits.find(visit => visit.status === 'prevue')
  const isToday = current === today()
  return <main className="ga-page">
    <header className="ga-head">
      <div className="ga-top"><button onClick={() => go('jour/' + shiftDay(current, -1))}>Veille</button>{!isToday && <button onClick={() => go('jour')}>Aujourd’hui</button>}<button onClick={() => go('jour/' + shiftDay(current, 1))}>Lendemain</button></div>
      <h1>{dayLabel(current)}</h1>
      {next && <div className="ga-next"><p>Prochaine visite</p><b>{hour(next.time)}</b><strong>{next.client.name}</strong><p>{[next.subject, next.client.city].filter(Boolean).join(', ')}</p>
        <Contact client={next.client} go={go} /><button className="ga-big" onClick={() => go('client/' + next.client_id)}>Ouvrir la fiche</button></div>}
      {data && !next && <p>{data.visits.length ? 'Toutes les visites sont terminées.' : 'Aucune visite prévue.'}</p>}
    </header>
    <div className="ga-body">
      {(!data || error) && <Problem error={error} retry={reload} />}
      {data && <>
        {!!data.visits.length && <><h2>Mes visites</h2>{data.visits.map(visit => <button key={visit.id} className={'ga-row' + (visit.status === 'terminee' ? ' done' : '')} onClick={() => go('client/' + visit.client_id)}>
          <time>{hour(visit.time)}</time><span><strong>{visit.client.name}</strong><small>{visit.subject}</small></span><Tag visit={visit} client={visit.client} /></button>)}</>}
        <div className="ga-sum"><div><b>{euros(data.received_cents)}</b><span>{isToday ? 'reçus aujourd’hui' : 'reçus ce jour-là'}</span></div><div><b>{euros(data.due_cents)}</b><span>à encaisser, tous clients</span></div></div>
        {data.visits.some(visit => visit.bring && visit.status === 'prevue') && <><h2>À emporter</h2><ul>{data.visits.filter(visit => visit.bring && visit.status === 'prevue').map(visit => <li className="ga-line" key={visit.id}>{visit.bring}<small>{visit.client.name}</small></li>)}</ul></>}
        <button className="ga-link" style={{ marginTop: 24 }} onClick={logout}>Se déconnecter</button>
      </>}
    </div>
  </main>
}
function Reopen({ visit, done }: { visit: Visit; done: () => void }) {
  const { busy, error, send } = useSend()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button className="ga-link" onClick={() => setAsking(true)}>Rouvrir cette visite</button>
  const effects = [visit.paid_cents > 0 && `le paiement de ${euros(visit.paid_cents)} sera annulé`, visit.on_plan && visit.minutes && `${duration(visit.minutes)} seront rendues au forfait`].filter(Boolean).join(' et ')
  return <div className="ga-card w"><p>Rouvrir cette visite ? Elle redeviendra prévue{effects && ', ' + effects}.</p>{error && <p className="ga-error" role="alert">{error}</p>}
    <div className="ga-acts"><button className="ga-ghost" disabled={busy} onClick={() => setAsking(false)}>Non, la garder</button><button className="ga-ghost" disabled={busy} onClick={() => send(async () => { await api(`visits/${visit.id}/reopen`, 'POST', { expected: visit.updated_at }); done() })}>{busy ? 'Un instant…' : 'Oui, rouvrir'}</button></div></div>
}
const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function ClientsScreen({ go }: { go: Go }) {
  const { data, error, reload } = useLoad<{ clients: Client[] }>('clients')
  const [search, setSearch] = useState('')
  const digits = search.replace(/\D/g, '')
  const found = data?.clients.filter(client => plain([client.name, client.city, client.ref].join(' ')).includes(plain(search.trim())) || (digits.length > 2 && client.phone.includes(digits)))
  return <main className="ga-page">
    <header className="ga-head"><h1>Clients</h1><button className="ga-big" onClick={() => go('nouveau')}>Ajouter un client</button></header>
    <div className="ga-body">
      <label className="ga-field">Rechercher<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Nom, commune ou téléphone" /></label>
      {(!data || error) && <Problem error={error} retry={reload} />}
      {found?.map(client => <button key={client.id} className="ga-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => go('client/' + client.id)}><span><strong>{client.name}</strong><small>{[client.city, client.ref].filter(Boolean).join(' · ')}</small></span>
        {client.due_cents > 0 ? <span className="ga-tag w">{euros(client.due_cents)}</span> : client.plan_left_minutes !== null ? <span className="ga-tag">{duration(client.plan_left_minutes)}</span> : null}</button>)}
      {found && !found.length && <p className="ga-empty">{data?.clients.length ? 'Aucun client ne correspond.' : 'Aucun client pour le moment.'}</p>}
    </div>
  </main>
}
export function ClientScreen({ id, go, notify }: { id: string; go: Go; notify: (message: string) => void }) {
  const { data, error, reload } = useLoad<ClientFile>('clients/' + id)
  if (!data) return <main className="ga-page"><div className="ga-body"><Problem error={error} retry={reload} /></div></main>
  const { client, payments } = data
  const planned = data.visits.filter(visit => visit.status === 'prevue').reverse()
  const past = data.visits.filter(visit => visit.status !== 'prevue')
  const link = 'client/' + id
  return <main className="ga-page">
    <header className="ga-head"><div className="ga-top"><button onClick={() => go('clients')}>Tous les clients</button><button onClick={() => go(link + '/modifier')}>Modifier</button></div>
      <h1>{client.name}</h1><p>{[client.address, client.city].filter(Boolean).join(', ') || 'Adresse à demander'}<br />{client.phone ? phoneLabel(client.phone) : 'Téléphone à demander'}{client.email && <><br />{client.email}</>}</p><Contact client={client} go={go} /></header>
    <div className="ga-body">
      {error && <Problem error={error} retry={reload} />}
      {client.plan_total_minutes !== null && client.plan_left_minutes !== null && <div className="ga-card"><b>{duration(client.plan_left_minutes)} restantes</b>sur un forfait de {duration(client.plan_total_minutes)}<progress aria-label="Temps restant" value={client.plan_left_minutes} max={client.plan_total_minutes} /></div>}
      {client.due_cents > 0 ? <div className="ga-card w"><b>{euros(client.due_cents)} à encaisser</b><button className="ga-ghost" style={{ marginTop: 12, width: '100%' }} onClick={() => go(link + '/paiement')}>Noter un paiement</button></div> : <div className="ga-card"><b>Rien à encaisser</b></div>}
      {client.ask && <><h2>À lui demander</h2><p className="ga-line">{client.ask}</p></>}
      {planned.map(visit => <section key={visit.id}><h2>{dayLabel(visit.day)}, {hour(visit.time)}</h2><p>{visit.subject}{visit.price_cents > 0 && ', ' + euros(visit.price_cents)}</p>
        {!!visit.tasks.length && <ul>{visit.tasks.map((task, index) => <li className="ga-line" key={index}>{task.t}</li>)}</ul>}{visit.bring && <p className="ga-line">À emporter : {visit.bring}</p>}
        <button className="ga-big" onClick={() => go(`${link}/terminer/${visit.id}`)}>Visite terminée</button><button className="ga-link" onClick={() => go(`${link}/visite/${visit.id}`)}>Modifier ou annuler cette visite</button></section>)}
      <button className="ga-ghost" style={{ marginTop: 24, width: '100%' }} onClick={() => go(link + '/visite')}>Prévoir une visite</button>
      {!!past.length && <><h2>Historique</h2><ul>{past.map(visit => <li className="ga-line" key={visit.id}><strong>{visit.subject}</strong>
        <small>{[dayLabel(visit.day, true), visit.status === 'annulee' ? 'annulée' : null, visit.minutes && duration(visit.minutes), visit.on_plan ? 'pris sur le forfait' : visit.status === 'terminee' && `${euros(visit.paid_cents)} reçus sur ${euros(visit.price_cents)}`].filter(Boolean).join(' · ')}</small>
        {visit.tasks.some(task => task.done) && <small>Fait : {visit.tasks.filter(task => task.done).map(task => task.t).join(', ')}</small>}{visit.status === 'terminee' && visit.tasks.some(task => !task.done) && <small>Reste à faire : {visit.tasks.filter(task => !task.done).map(task => task.t).join(', ')}</small>}{visit.note && <small>{visit.note}</small>}{visit.status === 'terminee' && <Reopen visit={visit} done={() => { reload(); notify('Visite rouverte') }} />}</li>)}</ul></>}
      {!!payments.length && <><h2>Paiements reçus</h2><ul>{payments.map(payment => <li className="ga-line" key={payment.id}><strong>{euros(payment.amount_cents)}</strong><small>{dayLabel(payment.day, true)} · {methodLabels[payment.method]}</small></li>)}</ul></>}
    </div>
  </main>
}
