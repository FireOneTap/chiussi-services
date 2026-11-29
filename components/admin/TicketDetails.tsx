'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CalendarPlus, Check, Clock3, History, Mail, MapPin, Phone, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { frenchDateTime, frenchDateTimeToISO, serviceTypes, statusLabels, ticketDate, ticketStatuses, type Ticket } from './TicketUtils'
import styles from './Tickets.module.css'

interface DetailProps {
  ticket: Ticket | null
  canEdit: boolean
  canPlan: boolean
  canDelete: boolean
  onClose: () => void
  onSaved: (ticket: Ticket) => void
  onChanged: (message: string) => void
  onPlan: (ticket: Ticket) => void
}

function ticketDraft(ticket: Ticket) {
  return {
    full_name: ticket.full_name, email: ticket.email, phone: ticket.phone, city: ticket.city,
    service_type: ticket.service_type, description: ticket.description, status: ticket.status,
    internal_notes: ticket.internal_notes || '', followUp: ticket.follow_up_at ? frenchDateTime(ticket.follow_up_at) : '',
  }
}
type Draft = ReturnType<typeof ticketDraft>
type TicketAction = 'trash' | 'restore' | 'delete'
const actionLabels = { trash: 'Mettre à la corbeille', restore: 'Restaurer la demande', delete: 'Supprimer définitivement' }

const historyLabels: Record<string, string> = {
  created: 'Demande créée', status_changed: 'Avancement modifié', contact_updated: 'Coordonnées du client modifiées',
  description_updated: 'Besoin du client modifié', notes_updated: 'Notes internes modifiées', follow_up_changed: 'Relance modifiée',
  trashed: 'Demande mise à la corbeille', restored: 'Demande restaurée', appointment_created: 'Rendez-vous ajouté',
  appointment_updated: 'Rendez-vous modifié', appointment_deleted: 'Rendez-vous supprimé',
}

function TicketHistory({ id, active, revision }: { id: string; active: boolean; revision?: string }) {
  const [events, setEvents] = useState<{ id: string; action: string; created_at: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const response = await fetch(`/api/admin/tickets/${id}/history`, { cache: 'no-store', signal: controller.signal })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Historique indisponible.')
        if (!controller.signal.aborted) { setEvents(result.events || []); setHasMore(!!result.hasMore) }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Historique indisponible.')
      } finally { if (!controller.signal.aborted) setLoading(false) }
    })()
    return () => controller.abort()
  }, [id, active, revision, retry])
  return <section hidden={!active} aria-labelledby="history-title">
    <h3 id="history-title" className={styles.sectionTitle}><History size={17} />Historique de la demande</h3>
    <p className={styles.fieldHint}>Les actions sont enregistrées depuis la mise en place de l’historique. Les échanges avec le client ne sont pas enregistrés automatiquement.</p>
    {loading ? <p className={styles.muted} role="status">Chargement de l’historique…</p> : error ? <div className="admin-alert" role="alert"><p>{error}</p><button type="button" className="admin-button secondary" onClick={() => setRetry(value => value + 1)}>Réessayer</button></div> : events.length ? <ol className={styles.historyList}>{events.map(event => <li key={event.id}><span className={styles.historyDot} aria-hidden="true" /><div><p>{historyLabels[event.action] || 'Demande mise à jour'}</p><time dateTime={event.created_at}>{ticketDate(event.created_at, true)}</time></div></li>)}</ol> : <p className={styles.historyEmpty}><Clock3 size={20} />Aucune action enregistrée pour le moment.</p>}
    {hasMore && <p className={styles.fieldHint}>Les 100 actions les plus récentes sont affichées.</p>}
  </section>
}

export function TicketDetails({ ticket, canEdit, canPlan, canDelete, onClose, onSaved, onChanged, onPlan }: DetailProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const [current, setCurrent] = useState<Ticket | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [savedDraft, setSavedDraft] = useState('')
  const [section, setSection] = useState<'follow' | 'contact' | 'history'>('follow')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [action, setAction] = useState<TicketAction | null>(null)
  const [confirmationText, setConfirmationText] = useState('')
  const [actionError, setActionError] = useState('')
  const dirty = !!draft && JSON.stringify(draft) !== savedDraft
  const editable = canEdit && !current?.deleted_at

  useEffect(() => {
    if (!ticket) { dialog.current?.close(); setAction(null); return }
    const initial = ticketDraft(ticket)
    setCurrent(ticket)
    setDraft(initial)
    setSavedDraft(JSON.stringify(initial))
    setSection('follow')
    setError('')
    setConflict(false)
    setSuccess(false)
    dialog.current?.showModal()
  }, [ticket])

  useEffect(() => {
    if (action) { setConfirmationText(''); setActionError(''); confirmation.current?.showModal() }
    else confirmation.current?.close()
  }, [action])

  useEffect(() => {
    if (!dirty || !ticket) return
    const preventUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', preventUnload)
    return () => window.removeEventListener('beforeunload', preventUnload)
  }, [dirty, ticket])

  function acceptDiscard() {
    return !dirty || window.confirm('Des modifications ne sont pas enregistrées. Voulez-vous continuer sans les enregistrer ? Votre brouillon sera abandonné.')
  }
  function requestClose() { if (!busy && acceptDiscard()) onClose() }
  function change(field: keyof Draft, value: string) {
    setDraft(valueBefore => valueBefore ? { ...valueBefore, [field]: value } : valueBefore)
    setSuccess(false)
  }
  function acceptTicket(next: Ticket) {
    const nextDraft = ticketDraft(next)
    setCurrent(next)
    setDraft(nextDraft)
    setSavedDraft(JSON.stringify(nextDraft))
    setConflict(false)
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!current || !draft || busy || !editable) return
    if (!draft.phone.trim() && !draft.email.trim()) { setSection('contact'); setError('Renseignez au moins un téléphone ou une adresse e-mail pour recontacter le client.'); return }
    if (draft.full_name.trim().length < 2 || draft.city.trim().length < 2 || !draft.description.trim()) {
      setSection('contact'); setError('Indiquez le nom, la commune et le besoin du client.'); return
    }
    const phone = draft.phone.trim().replace(/[\s.()-]/g, '')
    if (phone && !/^(?:0[1-9]\d{8}|\+33[1-9]\d{8})$/.test(phone)) {
      setSection('contact'); setError('Indiquez un numéro français valide, par exemple 06 00 00 00 00.'); return
    }
    const emailInput = event.currentTarget.elements.namedItem('edit-email') as HTMLInputElement | null
    if (emailInput && !emailInput.validity.valid) {
      setSection('contact'); setError('Indiquez une adresse e-mail valide.'); return
    }
    setBusy(true)
    setError('')
    setSuccess(false)
    try {
      const { followUp, ...fields } = draft
      const response = await fetch(`/api/admin/tickets/${current.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, follow_up_at: followUp ? frenchDateTimeToISO(followUp) : null, expected_updated_at: current.updated_at }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 409) setConflict(true)
        const issues = result.errors && typeof result.errors === 'object' ? Object.values(result.errors).filter(value => typeof value === 'string') : []
        throw new Error(issues.length ? issues.slice(0, 2).join(' ') : result.error || 'Impossible d’enregistrer cette demande.')
      }
      acceptTicket(result.ticket)
      onSaved(result.ticket)
      setSuccess(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Connexion indisponible. Votre brouillon est conservé.') }
    finally { setBusy(false) }
  }

  async function reload() {
    if (!current || busy || !acceptDiscard()) return
    setBusy(true)
    try {
      const response = await fetch(`/api/admin/tickets/${current.id}`, { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Impossible de recharger la demande.')
      acceptTicket(result.ticket)
      setSuccess(false)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Connexion indisponible. Votre brouillon est conservé.') }
    finally { setBusy(false) }
  }

  async function mutate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!current || !action || busy || !canDelete || (action === 'delete' && confirmationText !== 'SUPPRIMER')) return
    setBusy(true)
    setActionError('')
    try {
      const response = await fetch(`/api/admin/tickets/${current.id}`, {
        method: action === 'delete' ? 'DELETE' : 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(action === 'delete' ? { confirmation: confirmationText } : { action }), expected_updated_at: current.updated_at }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 409) { setConflict(true); setAction(null); setError(result.error || 'Cette demande a changé. Rechargez sa dernière version avant de réessayer.') }
        throw new Error(result.error || 'Cette action n’a pas pu être réalisée.')
      }
      setSavedDraft(JSON.stringify(draft))
      setAction(null)
      onChanged(action === 'trash' ? 'La demande a été déplacée dans la corbeille. Vous pouvez la restaurer à tout moment.' : action === 'restore' ? 'La demande et ses rendez-vous ont été restaurés.' : 'La demande, ses notes et ses rendez-vous ont été supprimés définitivement.')
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Connexion indisponible. Réessayez.') }
    finally { setBusy(false) }
  }

  return <>
    <dialog ref={dialog} className={`admin-dialog ${styles.detailDialog}`} aria-labelledby="ticket-detail-title"
      onCancel={event => { event.preventDefault(); requestClose() }}>
      {current && draft && <>
        <div className={styles.dialogHeading}>
          <div><p className={styles.eyebrow}>Fiche demande · {current.service_type}</p><h2 id="ticket-detail-title">{current.full_name}</h2><p className={styles.muted}>Reçue le {ticketDate(current.created_at, true)}</p></div>
          <button type="button" className={styles.closeButton} aria-label="Fermer la fiche demande" onClick={requestClose} disabled={busy}><X size={21} /></button>
        </div>
        {current.deleted_at && <p className={styles.trashBanner}><Trash2 size={17} />Dans la corbeille depuis le {ticketDate(current.deleted_at, true)}. Restaurez cette demande pour la modifier.</p>}
        <div className={styles.contactBar}>
          {current.phone && <a href={`tel:${current.phone.replace(/[^+\d]/g, '')}`}><Phone size={16} />{current.phone}</a>}
          {current.email && <a href={`mailto:${current.email}`}><Mail size={16} />{current.email}</a>}
          <span><MapPin size={16} />{current.city}</span>
        </div>
        <nav className={styles.detailSections} aria-label="Sections de la fiche demande">
          <button type="button" aria-pressed={section === 'follow'} onClick={() => setSection('follow')}>Suivi</button>
          <button type="button" aria-pressed={section === 'contact'} onClick={() => setSection('contact')}>Coordonnées et besoin</button>
          <button type="button" aria-pressed={section === 'history'} onClick={() => setSection('history')}>Historique</button>
        </nav>
        <form onSubmit={save} noValidate>
          <section hidden={section !== 'follow'} aria-label="Suivi de la demande">
            <div className={styles.customerMessage}><h3>Le besoin du client</h3><p>{current.description}</p></div>
            <div className={styles.formGrid}>
              <label className="admin-field" htmlFor="ticket-status">Avancement<select id="ticket-status" value={draft.status} disabled={!editable || busy} onChange={event => change('status', event.target.value)}>{!ticketStatuses.some(item => item === draft.status) && <option value={draft.status}>{draft.status || 'Statut inconnu'}</option>}{ticketStatuses.map(item => <option key={item} value={item}>{statusLabels[item]}</option>)}</select></label>
              <label className="admin-field" htmlFor="ticket-follow-up">Prochaine relance <span className={styles.optional}>(facultatif)</span><input id="ticket-follow-up" type="datetime-local" value={draft.followUp} disabled={!editable || busy} onChange={event => change('followUp', event.target.value)} /><span className={styles.fieldHint}>Heure de France. Repère dans ce tableau, sans notification automatique.</span></label>
            </div>
            <label className={`admin-field ${styles.notesField}`} htmlFor="ticket-notes">Notes internes<textarea id="ticket-notes" rows={5} maxLength={5000} value={draft.internal_notes} disabled={!editable || busy} placeholder="Échange téléphonique, diagnostic, matériel à prévoir…" onChange={event => change('internal_notes', event.target.value)} /><span className={styles.fieldHint}>Visibles uniquement dans l’administration. Ne notez aucun mot de passe.</span></label>
          </section>
          <section hidden={section !== 'contact'} aria-label="Coordonnées et besoin du client">
            <div className={styles.formGrid}>
              <label className="admin-field" htmlFor="edit-full-name">Nom du client<input id="edit-full-name" required minLength={2} maxLength={100} value={draft.full_name} disabled={!editable || busy} onChange={event => change('full_name', event.target.value)} autoComplete="off" /></label>
              <label className="admin-field" htmlFor="edit-city">Commune<input id="edit-city" required minLength={2} maxLength={100} value={draft.city} disabled={!editable || busy} onChange={event => change('city', event.target.value)} autoComplete="off" /></label>
              <label className="admin-field" htmlFor="edit-phone">Téléphone<input id="edit-phone" type="tel" maxLength={30} value={draft.phone} disabled={!editable || busy} onChange={event => change('phone', event.target.value)} autoComplete="off" /></label>
              <label className="admin-field" htmlFor="edit-email">Adresse e-mail<input id="edit-email" type="email" maxLength={254} value={draft.email} disabled={!editable || busy} onChange={event => change('email', event.target.value)} autoComplete="off" /></label>
            </div>
            <p className={styles.fieldHint}>Un téléphone ou une adresse e-mail suffit pour recontacter le client.</p>
            <label className={`admin-field ${styles.notesField}`} htmlFor="edit-service">Type de demande<select id="edit-service" value={draft.service_type} disabled={!editable || busy} onChange={event => change('service_type', event.target.value)}>{!serviceTypes.some(type => type === draft.service_type) && <option value={draft.service_type}>{draft.service_type}</option>}{serviceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
            <label className={`admin-field ${styles.notesField}`} htmlFor="edit-description">Besoin du client<textarea id="edit-description" rows={5} required minLength={1} maxLength={2000} value={draft.description} disabled={!editable || busy} onChange={event => change('description', event.target.value)} /><span className={styles.fieldHint}>Description obligatoire, 2 000 caractères maximum. Les coordonnées et le besoin sont aussi mis à jour sur les rendez-vous liés.</span></label>
          </section>
          <TicketHistory id={current.id} active={section === 'history'} revision={current.updated_at} />
          {error && <div className="admin-alert" role="alert"><p>{error}</p>{conflict && <><p>Votre brouillon est conservé. Rechargez la version actuelle pour reprendre sur les dernières informations.</p><button className="admin-button secondary" type="button" disabled={busy} onClick={() => void reload()}><RotateCcw size={16} />Recharger la dernière version</button></>}</div>}
          {success && <p className={styles.savedMessage} role="status"><Check size={17} />Les modifications sont enregistrées.</p>}
          {dirty && !success && <p className={styles.draftNotice}>Modifications non enregistrées</p>}
          <div className={styles.dialogActions}>
            {editable && <button className="admin-button" disabled={busy || !dirty || conflict}><Save size={17} />{busy ? 'Enregistrement…' : 'Enregistrer'}</button>}
            {canPlan && !current.deleted_at && <button className="admin-button secondary" type="button" disabled={busy} onClick={() => { if (acceptDiscard()) onPlan(current) }}><CalendarPlus size={17} />Planifier</button>}
            <button className={`admin-button secondary ${styles.closeAction}`} type="button" disabled={busy} onClick={requestClose}>Fermer</button>
          </div>
        </form>
        {canDelete && <div className={styles.dangerZone}>
          {current.deleted_at ? <><button className="admin-button secondary" type="button" disabled={busy} onClick={() => setAction('restore')}><RotateCcw size={16} />Restaurer la demande</button><button className="admin-button danger" type="button" disabled={busy} onClick={() => setAction('delete')}><Trash2 size={16} />Supprimer définitivement</button></> : <><span>Cette demande n’a plus lieu d’être ?</span><button className={styles.trashButton} type="button" disabled={busy} onClick={() => { if (acceptDiscard()) setAction('trash') }}><Trash2 size={16} />Mettre à la corbeille</button></>}
        </div>}
      </>}
    </dialog>
    <dialog ref={confirmation} className={`admin-dialog ${styles.smallDialog}`} aria-labelledby="ticket-confirm-title" onCancel={event => { if (busy) event.preventDefault(); else setAction(null) }}>
      {action && <form onSubmit={mutate}>
        <div className={styles.dialogHeading}><div><p className={styles.eyebrow}>Confirmer l’action</p><h2 id="ticket-confirm-title">{actionLabels[action]}</h2></div><button type="button" className={styles.closeButton} aria-label="Annuler cette action" disabled={busy} onClick={() => setAction(null)}><X size={21} /></button></div>
        <p className={styles.confirmClient}>{current?.full_name}</p>
        <p className={styles.confirmDescription}>{action === 'trash' ? 'La demande sera retirée du carnet et ses rendez-vous seront masqués dans le planning. Ses notes et ses informations seront conservées. Vous pourrez tout restaurer depuis la corbeille.' : action === 'restore' ? 'La demande retrouvera le carnet et ses rendez-vous seront à nouveau visibles dans le planning. Vérifiez les horaires si la demande est ancienne.' : 'Cette action est irréversible. La demande, les coordonnées qu’elle contient, ses notes, son historique et tous ses rendez-vous liés seront définitivement effacés.'}</p>
        {action === 'delete' && <label className="admin-field" htmlFor="delete-confirmation">Tapez SUPPRIMER pour confirmer<input id="delete-confirmation" value={confirmationText} autoComplete="off" spellCheck={false} disabled={busy} onChange={event => setConfirmationText(event.target.value)} /></label>}
        {actionError && <p className="admin-alert" role="alert">{actionError}</p>}
        <div className={styles.dialogActions}><button className={`admin-button ${action === 'restore' ? '' : 'danger'}`} disabled={busy || (action === 'delete' && confirmationText !== 'SUPPRIMER')}>{busy ? 'Traitement…' : actionLabels[action]}</button><button className="admin-button secondary" type="button" disabled={busy} onClick={() => setAction(null)}>Annuler</button></div>
      </form>}
    </dialog>
  </>
}
