'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import FullCalendar from '@fullcalendar/react'
import type { DatesSetArg, EventClickArg, EventContentArg, EventDropArg } from '@fullcalendar/core'
import frLocale from '@fullcalendar/core/locales/fr'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin, { type EventResizeDoneArg } from '@fullcalendar/interaction'
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Download, Mail, MapPin, Phone, RefreshCw, Trash2, X } from 'lucide-react'
import { downloadAppointmentCalendar } from '@/lib/calendarExport'
import styles from './AdminCalendar.module.css'

interface Contact { full_name?: string; city: string; phone: string; email: string; service_type: string; description: string }
interface Appointment extends Contact {
  id: string; title: string; start_time: string; end_time: string; status: string; ticket_id: string | null
  tickets: Contact | null
}
type CalendarView = 'timeGridDay' | 'timeGridWeek' | 'dayGridMonth' | 'agenda'
const views: { value: CalendarView; label: string }[] = [
  { value: 'timeGridDay', label: 'Jour' }, { value: 'timeGridWeek', label: 'Semaine' },
  { value: 'dayGridMonth', label: 'Mois' }, { value: 'agenda', label: 'Liste' },
]
function localDateTime(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
function timeLabel(value: string) { return new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }
function contactFor(appointment: Appointment) { return appointment.tickets || appointment }

export default function AdminCalendar() {
  const calendar = useRef<FullCalendar>(null)
  const range = useRef({ start: '', end: '' })
  const requestNumber = useRef(0)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<CalendarView>('timeGridWeek')
  const [title, setTitle] = useState('Cette semaine')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [description, setDescription] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)

  const fetchEvents = useCallback(async () => {
    if (!range.current.start) return
    const requestId = ++requestNumber.current
    setLoading(true)
    try {
      const response = await fetch('/api/admin/appointments?' + new URLSearchParams(range.current), { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Impossible de charger le planning.')
      if (requestId !== requestNumber.current) return
      setAppointments(result.appointments)
      setError(null)
    } catch (cause) {
      if (requestId === requestNumber.current) setError(cause instanceof Error ? cause.message : 'Connexion indisponible.')
    } finally { if (requestId === requestNumber.current) setLoading(false) }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(max-width: 700px)').matches) setView('agenda')
    const listener = () => { void fetchEvents() }
    window.addEventListener('appointment-planned', listener)
    return () => { ++requestNumber.current; window.removeEventListener('appointment-planned', listener) }
  }, [fetchEvents])
  useEffect(() => {
    if (selected) dialog.current?.showModal()
    else dialog.current?.close()
  }, [selected])
  useEffect(() => {
    const frame = requestAnimationFrame(() => calendar.current?.getApi().updateSize())
    return () => cancelAnimationFrame(frame)
  }, [view])

  const events = useMemo(() => appointments.map(appointment => {
    const contact = contactFor(appointment)
    return { id: appointment.id, title: contact.full_name || appointment.title, start: appointment.start_time,
      end: appointment.end_time, extendedProps: { city: contact.city, status: appointment.status },
      backgroundColor: appointment.status === 'termine' ? '#e0f3e8' : '#d8f8fc',
      borderColor: appointment.status === 'termine' ? '#96cdb0' : '#74d4e0', textColor: '#102938' }
  }), [appointments])
  const agendaDays = useMemo(() => {
    const grouped = new Map<string, Appointment[]>()
    for (const appointment of appointments) {
      const key = new Date(appointment.start_time).toLocaleDateString('fr-CA')
      grouped.set(key, [...(grouped.get(key) || []), appointment])
    }
    return [...grouped.entries()]
  }, [appointments])

  const mutate = async (id: string, method: 'PATCH' | 'DELETE', body?: object) => {
    const response = await fetch('/api/admin/appointments/' + id, { method, headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'La modification a échoué.')
    await fetchEvents()
    window.dispatchEvent(new Event('ticket-planned'))
  }
  const handleMove = async (info: EventDropArg | EventResizeDoneArg) => {
    try {
      if (!info.event.start || !info.event.end) throw new Error('Date invalide.')
      await mutate(info.event.id, 'PATCH', { start_time: info.event.start.toISOString(), end_time: info.event.end.toISOString() })
      setSuccess('Les horaires du rendez-vous ont été mis à jour.')
    } catch (cause) { info.revert(); setError(cause instanceof Error ? cause.message : 'Impossible de déplacer le rendez-vous.') }
  }
  const openAppointment = (appointment: Appointment) => {
    setSelected(appointment)
    setStart(localDateTime(appointment.start_time))
    setEnd(localDateTime(appointment.end_time))
    setDescription(contactFor(appointment).description || '')
    setDialogError(null)
    setSuccess(null)
  }
  const openEvent = (info: EventClickArg) => {
    const appointment = appointments.find(item => item.id === info.event.id)
    if (appointment) openAppointment(appointment)
  }
  const saveSelected = async (method: 'PATCH' | 'DELETE', body?: object, message = 'Le rendez-vous a été mis à jour.') => {
    if (!selected || busy) return
    if (method === 'DELETE' && !window.confirm('Supprimer ce rendez-vous du planning ? La demande du client sera conservée.')) return
    setBusy(true)
    setDialogError(null)
    try {
      await mutate(selected.id, method, body)
      setSelected(null)
      setSuccess(method === 'DELETE' ? 'Le rendez-vous a été supprimé. La demande du client est conservée.' : message)
    } catch (cause) { setDialogError(cause instanceof Error ? cause.message : 'La modification a échoué.') }
    finally { setBusy(false) }
  }
  const saveDates = () => {
    const startDate = new Date(start)
    const endDate = new Date(end)
    const duration = endDate.getTime() - startDate.getTime()
    if (!start || !end || !Number.isFinite(duration) || duration <= 0 || duration > 86400000) {
      setDialogError('Choisissez une fin après le début, pour une durée maximale de 24 heures.')
      return
    }
    void saveSelected('PATCH', { start_time: startDate.toISOString(), end_time: endDate.toISOString() }, 'Les horaires du rendez-vous ont été mis à jour.')
  }
  const changeView = (next: CalendarView) => {
    setView(next)
    calendar.current?.getApi().changeView(next === 'agenda' ? 'timeGridWeek' : next)
  }
  const renderEvent = (info: EventContentArg) => <div className={styles.event}>
    <span>{info.timeText}</span><strong>{info.event.title}</strong><span>{info.event.extendedProps.city}</span>
    {info.event.extendedProps.status === 'termine' && <span>Terminé</span>}
  </div>
  const selectedContact = selected ? contactFor(selected) : null
  const selectedDuration = (Date.parse(end) - Date.parse(start)) / 60000

  return <section aria-label="Calendrier des interventions" className={`admin-panel ${styles.calendarPanel}`}>
    <div className={styles.toolbar}>
      <div className={styles.navigation}>
        <button type="button" className="admin-button secondary" aria-label="Période précédente" onClick={() => calendar.current?.getApi().prev()}><ChevronLeft size={18} /></button>
        <button type="button" className="admin-button secondary" aria-label="Période suivante" onClick={() => calendar.current?.getApi().next()}><ChevronRight size={18} /></button>
        <button type="button" className="admin-button secondary" onClick={() => calendar.current?.getApi().today()}>Aujourd’hui</button>
      </div>
      <h2 className={styles.rangeTitle} aria-live="polite">{title}</h2>
      <div className={styles.views} aria-label="Affichage du planning">
        {views.map(item => <button key={item.value} type="button" aria-pressed={view === item.value}
          className={view === item.value ? styles.activeView : ''} onClick={() => changeView(item.value)}>{item.label}</button>)}
      </div>
    </div>
    <div className={styles.summary}>
      <span><CalendarDays size={16} />{loading ? 'Chargement du planning…' : `${appointments.length} rendez-vous sur cette période`}</span>
      <button type="button" className={styles.refresh} onClick={() => void fetchEvents()} disabled={loading}><RefreshCw size={15} aria-hidden="true" />Actualiser</button>
    </div>
    {error && <p role="alert" className="admin-alert">{error}</p>}
    {success && <p role="status" className={styles.success}><Check size={17} />{success}</p>}
    <div className={styles.calendar} hidden={view === 'agenda'} aria-busy={loading}>
      <FullCalendar ref={calendar} plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]} initialView="timeGridWeek"
        events={events} locale={frLocale} height="680px" editable eventContent={renderEvent}
        eventClick={openEvent} eventDrop={handleMove} eventResize={handleMove} headerToolbar={false}
        firstDay={1} nowIndicator allDaySlot={false} slotMinTime="06:00:00" slotMaxTime="23:00:00" scrollTime="08:00:00"
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }} dayMaxEvents={3}
        datesSet={(info: DatesSetArg) => { setTitle(info.view.title); range.current = { start: info.start.toISOString(), end: info.end.toISOString() }; void fetchEvents() }} />
    </div>
    {view === 'agenda' && <div className={styles.agenda} aria-busy={loading}>
      {!appointments.length && !loading && !error && <div className="admin-empty"><CalendarDays size={32} /><h3>Une semaine sans rendez-vous</h3><p>Planifiez une intervention depuis une demande client.</p><Link className="admin-button secondary" href="/dashboard">Voir les demandes<ArrowRight size={16} /></Link></div>}
      {agendaDays.map(([day, items]) => <section className={styles.agendaDay} key={day}>
        <h3>{new Date(items[0].start_time).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        {items.map(appointment => {
          const contact = contactFor(appointment)
          return <button type="button" className={styles.agendaItem} key={appointment.id} onClick={() => openAppointment(appointment)}>
            <span className={styles.agendaTime}><strong>{timeLabel(appointment.start_time)}</strong><span>{timeLabel(appointment.end_time)}</span></span>
            <span className={styles.agendaInfo}><strong>{contact.full_name || appointment.title}</strong><span>{contact.service_type || 'Intervention'}{contact.city ? ` · ${contact.city}` : ''}</span></span>
            <span className={`${styles.status} ${appointment.status === 'termine' ? styles.finished : ''}`}>{appointment.status === 'termine' ? 'Terminé' : 'Prévu'}</span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        })}
      </section>)}
    </div>}
    <p className={styles.helper}>Ouvrez un rendez-vous pour modifier ses horaires, contacter le client ou l’ajouter à votre agenda. Les horaires suivent le fuseau de cet appareil.</p>
    <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else setSelected(null) }} onClose={() => setSelected(null)}
      aria-labelledby="appointment-title" className={`admin-dialog ${styles.dialog}`}>
      {selected && selectedContact && <>
        <div className={styles.dialogHeading}><div><span className={styles.eyebrow}>Rendez-vous</span><h2 id="appointment-title">{selectedContact.full_name || selected.title}</h2><p>{selectedContact.service_type || 'Intervention informatique'}</p></div>
          <button type="button" className="admin-button secondary" disabled={busy} onClick={() => setSelected(null)} aria-label="Fermer le rendez-vous"><X size={18} /></button></div>
        <div className={styles.contactLinks}>
          {selectedContact.phone && <a className="admin-button secondary" href={`tel:${selectedContact.phone.replace(/[^+\d]/g, '')}`}><Phone size={16} />Appeler</a>}
          {selectedContact.email && <a className="admin-button secondary" href={`mailto:${selectedContact.email}`}><Mail size={16} />E-mail</a>}
          <button type="button" className="admin-button secondary" onClick={() => downloadAppointmentCalendar({ ...selected, ...selectedContact, title: selectedContact.full_name || selected.title })}><Download size={16} />Ajouter à mon agenda</button>
        </div>
        {selectedContact.city && <p className={styles.location}><MapPin size={16} />{selectedContact.city}</p>}
        {dialogError && <p role="alert" className="admin-alert">{dialogError}</p>}
        <section className={styles.dialogSection} aria-labelledby="appointment-times-heading">
          <h3 id="appointment-times-heading">Horaires de l’intervention</h3>
          <div className={styles.dates}><label>Début<input className="admin-field" type="datetime-local" value={start} onChange={event => setStart(event.target.value)} disabled={busy} required /></label>
            <label>Fin<input className="admin-field" type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} disabled={busy} required /></label></div>
          {Number.isFinite(selectedDuration) && selectedDuration > 0 && <p className={styles.duration}><Clock3 size={15} />Durée : {Math.floor(selectedDuration / 60) ? `${Math.floor(selectedDuration / 60)} h ` : ''}{selectedDuration % 60 ? `${selectedDuration % 60} min` : ''}</p>}
          <button type="button" className="admin-button" disabled={busy || (start === localDateTime(selected.start_time) && end === localDateTime(selected.end_time))} onClick={saveDates}>Enregistrer les horaires</button>
        </section>
        <section className={styles.dialogSection} aria-labelledby="appointment-description-label">
          <label id="appointment-description-label" htmlFor="appointment-description">Description de la demande</label>
          <textarea id="appointment-description" className="admin-field" rows={4} maxLength={2000} value={description} disabled={busy} onChange={event => setDescription(event.target.value)} />
          <p className={styles.small}>Cette description est partagée avec la fiche de la demande client.</p>
          <button type="button" className="admin-button secondary" disabled={busy || !description.trim() || description === selectedContact.description} onClick={() => void saveSelected('PATCH', { description }, 'La description de la demande a été enregistrée.')}>Enregistrer la description</button>
        </section>
        <div className={styles.dialogFooter}>
          <button type="button" className="admin-button cyan" disabled={busy} onClick={() => void saveSelected('PATCH', { status: selected.status === 'termine' ? 'prevu' : 'termine' })}><Check size={17} />{selected.status === 'termine' ? 'Remettre en prévu' : 'Terminer l’intervention'}</button>
          <button type="button" className="admin-button danger" disabled={busy} onClick={() => void saveSelected('DELETE')}><Trash2 size={16} />Supprimer le rendez-vous</button>
        </div>
      </>}
    </dialog>
  </section>
}
