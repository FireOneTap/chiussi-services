'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarPlus, MapPin, Plus, X } from 'lucide-react'
import { frenchDateTimeToISO, serviceTypes, type Ticket } from './TicketUtils'
import styles from './Tickets.module.css'

export { TicketDetails } from './TicketDetails'

interface PlanProps { ticket: Ticket | null; onClose: () => void; onPlanned: () => void }

export function TicketPlanning({ ticket, onClose, onPlanned }: PlanProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [date, setDate] = useState('')
  const [duration, setDuration] = useState('90')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function requestClose() {
    if (!busy && (!date || window.confirm('Ce rendez-vous n’est pas enregistré. Voulez-vous fermer la planification ?'))) onClose()
  }

  useEffect(() => {
    if (!ticket) { dialog.current?.close(); return }
    setDate('')
    setDuration('90')
    setError('')
    dialog.current?.showModal()
  }, [ticket])

  async function plan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ticket || busy || !date) return
    setBusy(true)
    setError('')
    try {
      const start = frenchDateTimeToISO(date)
      const response = await fetch('/api/admin/appointments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket_id: ticket.id, start_time: start,
          end_time: new Date(Date.parse(start) + Number(duration) * 60000).toISOString() }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Impossible de planifier ce rendez-vous.')
      onPlanned()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connexion indisponible. Réessayez.')
    } finally { setBusy(false) }
  }

  return (
    <dialog ref={dialog} className={`admin-dialog ${styles.smallDialog}`} aria-labelledby="ticket-plan-title"
      onCancel={event => { event.preventDefault(); requestClose() }}>
      <form onSubmit={plan}>
        <div className={styles.dialogHeading}>
          <div><p className={styles.eyebrow}>Organiser une intervention</p><h2 id="ticket-plan-title">Planifier un rendez-vous</h2></div>
          <button type="button" className={styles.closeButton} aria-label="Fermer la planification" disabled={busy} onClick={requestClose}><X size={21} /></button>
        </div>
        <p className={styles.planClient}><strong>{ticket?.full_name}</strong><span><MapPin size={15} />{ticket?.city}</span></p>
        <label className="admin-field" htmlFor="planning-date">Date et heure de début
          <input id="planning-date" type="datetime-local" required value={date} disabled={busy} onChange={event => setDate(event.target.value)} />
          <span className={styles.fieldHint}>Les horaires sont exprimés en heure de France.</span>
        </label>
        <label className={`admin-field ${styles.notesField}`} htmlFor="planning-duration">Durée prévue
          <select id="planning-duration" value={duration} disabled={busy} onChange={event => setDuration(event.target.value)}>
            {[30, 60, 90, 120, 180, 240].map(minutes => <option value={minutes} key={minutes}>{minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ' 30' : ''}`}</option>)}
          </select>
        </label>
        <p className={styles.fieldHint}>Le rendez-vous apparaîtra dans le planning. Confirmez l’horaire avec le client par téléphone ou par e-mail.</p>
        {error && <p role="alert" className="admin-alert">{error}</p>}
        <div className={styles.dialogActions}>
          <button className="admin-button" disabled={busy}><CalendarPlus size={17} />{busy ? 'Enregistrement…' : 'Planifier'}</button>
          <button className="admin-button secondary" type="button" disabled={busy} onClick={requestClose}>Annuler</button>
        </div>
      </form>
    </dialog>
  )
}

interface CreateProps { open: boolean; onClose: () => void; onCreated: (ticket: Ticket) => void }

export function TicketCreate({ open, onClose, onCreated }: CreateProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const idempotencyKey = useRef('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  function requestClose() {
    if (!busy && (!dirty || window.confirm('Cette demande n’est pas enregistrée. Voulez-vous abandonner le formulaire ?'))) onClose()
  }

  useEffect(() => {
    if (!open) { dialog.current?.close(); return }
    idempotencyKey.current = crypto.randomUUID()
    form.current?.reset()
    setDirty(false)
    setError('')
    dialog.current?.showModal()
  }, [open])

  useEffect(() => {
    if (!open || !dirty) return
    const preventUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', preventUnload)
    return () => window.removeEventListener('beforeunload', preventUnload)
  }, [open, dirty])

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const body = Object.fromEntries(['full_name', 'email', 'phone', 'city', 'description', 'service_type']
      .map(field => [field, String(data.get(field) || '').trim()]))
    if (!body.email && !body.phone) { setError('Renseignez au moins un téléphone ou une adresse e-mail pour recontacter le client.'); return }
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/tickets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, idempotency_key: idempotencyKey.current }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Impossible de créer cette demande.')
      onCreated(result.ticket)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connexion indisponible. Vos informations sont conservées dans ce formulaire.')
    } finally { setBusy(false) }
  }

  return (
    <dialog ref={dialog} className={`admin-dialog ${styles.detailDialog}`} aria-labelledby="ticket-create-title"
      onCancel={event => { event.preventDefault(); requestClose() }}>
      <form ref={form} onSubmit={create} onChange={() => setDirty(true)}>
        <div className={styles.dialogHeading}>
          <div><p className={styles.eyebrow}>Un appel, une nouvelle demande</p><h2 id="ticket-create-title">Ajouter une demande</h2><p className={styles.muted}>Retrouvez ici les demandes reçues en dehors du site.</p></div>
          <button className={styles.closeButton} type="button" aria-label="Fermer la nouvelle demande" disabled={busy} onClick={requestClose}><X size={21} /></button>
        </div>
        <div className={styles.formGrid}>
          <label className="admin-field" htmlFor="manual-full-name">Nom du client<input id="manual-full-name" name="full_name" required minLength={2} maxLength={100} autoComplete="off" disabled={busy} /></label>
          <label className="admin-field" htmlFor="manual-city">Commune<input id="manual-city" name="city" required minLength={2} maxLength={100} autoComplete="off" placeholder="La Garde-Freinet" disabled={busy} /></label>
          <label className="admin-field" htmlFor="manual-phone">Téléphone<input id="manual-phone" name="phone" type="tel" maxLength={30} autoComplete="off" placeholder="06 00 00 00 00" disabled={busy} /></label>
          <label className="admin-field" htmlFor="manual-email">Adresse e-mail<input id="manual-email" name="email" type="email" maxLength={254} autoComplete="off" disabled={busy} /></label>
        </div>
        <p className={styles.fieldHint}>Un numéro de téléphone ou une adresse e-mail suffit.</p>
        <label className={`admin-field ${styles.notesField}`} htmlFor="manual-service">Type de demande<select id="manual-service" name="service_type" disabled={busy}>{serviceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
        <label className={`admin-field ${styles.notesField}`} htmlFor="manual-description">Besoin du client<textarea id="manual-description" name="description" rows={4} required minLength={10} maxLength={2000} disabled={busy} placeholder="Résumez le problème et les informations utiles pour intervenir…" /><span className={styles.fieldHint}>10 à 2 000 caractères. Aucun mot de passe.</span></label>
        {error && <p className="admin-alert" role="alert">{error}</p>}
        <div className={styles.dialogActions}>
          <button className="admin-button" disabled={busy}><Plus size={17} />{busy ? 'Création…' : 'Créer la demande'}</button>
          <button type="button" className="admin-button secondary" disabled={busy} onClick={requestClose}>Annuler</button>
        </div>
      </form>
    </dialog>
  )
}
