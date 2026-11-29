'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowRight, CalendarDays, CalendarPlus, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Inbox, Mail, MapPin, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { TicketCreate, TicketDetails, TicketPlanning } from '@/components/admin/TicketDialogs'
import { frenchDateTime, isOpenTicket, needsFollowUp, searchText, serviceTypes, statusLabels, ticketCSV, ticketDate, ticketStatuses, type Ticket } from '@/components/admin/TicketUtils'
import { useAuth } from '@/lib/useAuth'
import styles from '@/components/admin/Tickets.module.css'

export default function DashboardPage() {
  const { isAuthenticated, permissions } = useAuth()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<'active' | 'trash'>('active')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [metrics, setMetrics] = useState({ new: 0, open: 0, followUp: 0, completed: 0, trash: 0 })
  const limit = 25
  const [totalCount, setTotalCount] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [service, setService] = useState('all')
  const [followUpOnly, setFollowUpOnly] = useState(false)
  const [sort, setSort] = useState('recent')
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [planningTicket, setPlanningTicket] = useState<Ticket | null>(null)
  const [creating, setCreating] = useState(false)
  const [now, setNow] = useState(Date.now())
  const requestNumber = useRef(0)
  const canPlan = permissions.includes('manage:appointments')
  const canEdit = permissions.includes('update:tickets')
  const canCreate = permissions.includes('create:tickets')
  const canDelete = permissions.includes('delete:tickets')

  useEffect(() => {
    const nextQuery = search.trim()
    if (nextQuery === query) return
    const timeout = window.setTimeout(() => { setQuery(nextQuery); setPage(1) }, 300)
    return () => window.clearTimeout(timeout)
  }, [search, query])

  const fetchTickets = useCallback(async () => {
    const request = ++requestNumber.current
    setRefreshing(true)
    setError('')
    try {
      const parameters = new URLSearchParams({ q: query, status, service, sort, view, page: String(page), limit: String(limit) })
      if (followUpOnly) parameters.set('followUp', '1')
      const response = await fetch(`/api/admin/tickets?${parameters}`, { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Impossible de charger les demandes.')
      if (request !== requestNumber.current) return
      setTickets(result.tickets || [])
      if (result.stats) setMetrics(result.stats)
      setTotalCount(result.count ?? result.tickets?.length ?? 0)
      if (result.count > 0 && page > Math.ceil(result.count / limit)) setPage(Math.ceil(result.count / limit))
      else if (!result.count && page > 1) setPage(1)
      setNow(Date.now())
    } catch (cause) {
      if (request === requestNumber.current) setError(cause instanceof Error ? cause.message : 'Connexion au serveur indisponible.')
    } finally {
      if (request === requestNumber.current) { setLoading(false); setRefreshing(false) }
    }
  }, [query, status, service, sort, view, page, followUpOnly])

  useEffect(() => {
    if (!isAuthenticated) return
    void fetchTickets()
    const listener = () => { void fetchTickets() }
    window.addEventListener('ticket-planned', listener)
    const clock = window.setInterval(() => setNow(Date.now()), 60000)
    return () => { window.removeEventListener('ticket-planned', listener); window.clearInterval(clock) }
  }, [isAuthenticated, fetchTickets])

  const filtersActive = !!search || status !== 'all' || service !== 'all' || followUpOnly
  function resetFilters() { setSearch(''); setQuery(''); setStatus('all'); setService('all'); setFollowUpOnly(false); setSort('recent'); setPage(1) }
  function filterMetric(nextStatus: string, relance = false) {
    resetFilters()
    setView('active')
    setStatus(nextStatus)
    setFollowUpOnly(relance)
    document.getElementById('demands')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
  }
  function savedTicket(ticket: Ticket) {
    void fetchTickets()
    setNotice(`La demande de ${ticket.full_name} a été mise à jour.`)
  }
  function createdTicket(ticket: Ticket) {
    resetFilters()
    setView('active')
    void fetchTickets()
    setNotice(`La demande de ${ticket.full_name} a été créée.`)
  }
  function exportTickets() {
    const url = URL.createObjectURL(new Blob([ticketCSV(tickets)], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `chiussi-demandes-page-${page}-${frenchDateTime(new Date()).slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice(`${tickets.length} demande${tickets.length > 1 ? 's' : ''} de cette page exportée${tickets.length > 1 ? 's' : ''}. Le fichier contient les coordonnées de vos clients : conservez-le dans un espace privé.`)
  }

  return (
    <div className={styles.dashboard}>
      <header className="admin-page-heading">
        <div><p className={styles.eyebrow}>Votre activité, simplement</p><h1>Demandes clients</h1><p>Du premier contact à l’intervention, gardez le fil.</p></div>
        <div className={styles.headingActions}><Link className="admin-button secondary" href="/planning"><CalendarDays size={18} />Voir le planning</Link>{canCreate && <button className="admin-button" onClick={() => setCreating(true)}><Plus size={18} />Nouvelle demande</button>}</div>
      </header>
      <div className={styles.metrics} aria-label="Vue d’ensemble des demandes">
        {[
          { label: 'Nouvelles demandes', value: metrics.new, hint: 'Le premier contact à prendre', icon: Inbox, tone: 'cyan', status: 'nouveau' },
          { label: 'Dossiers en cours', value: metrics.open, hint: 'Toutes les demandes actives', icon: CalendarDays, tone: 'navy', status: 'active' },
          { label: 'À relancer', value: metrics.followUp, hint: 'La date de rappel est arrivée', icon: Clock3, tone: 'amber', status: 'all', relance: true },
          { label: 'Demandes terminées', value: metrics.completed, hint: 'Les dossiers clôturés', icon: CheckCircle2, tone: 'green', status: 'terminé' },
        ].map(metric => <button key={metric.label} className={`${styles.metric} ${styles[metric.tone]}`} onClick={() => filterMetric(metric.status, metric.relance)} disabled={loading}>
          <span className={styles.metricTop}><span>{metric.label}</span><span className={styles.metricIcon}><metric.icon size={20} /></span></span>
          <strong>{loading ? '—' : metric.value}</strong><span className={styles.metricHint}>{metric.hint}<ArrowRight size={16} /></span>
        </button>)}
      </div>
      {notice && <div className={styles.notice} role="status"><CheckCircle2 size={19} /><p>{notice}</p><button type="button" aria-label="Masquer la confirmation" onClick={() => setNotice('')}><X size={17} /></button></div>}
      {error && <div className={`admin-alert ${styles.loadError}`} role="alert"><p>{error}</p><button type="button" className="admin-button secondary" onClick={() => void fetchTickets()} disabled={refreshing}><RefreshCw size={16} />Réessayer</button></div>}
      <section id="demands" className={`admin-panel ${styles.requests}`} aria-labelledby="requests-title">
        <div className={styles.sectionHeading}><div><h2 id="requests-title">{view === 'trash' ? 'Corbeille' : 'Votre carnet de demandes'} <span>{loading ? '…' : totalCount}</span></h2><p>{view === 'trash' ? 'Restaurez une demande ou supprimez-la définitivement.' : 'Les informations utiles, au bon endroit.'}</p></div><div className={styles.tableActions}>
          <button className={`admin-button secondary ${styles.refreshButton}`} type="button" disabled={refreshing} onClick={() => void fetchTickets()} aria-label="Actualiser les demandes" title="Actualiser"><RefreshCw size={17} className={refreshing ? styles.spinning : ''} /></button>
          <button className="admin-button secondary" type="button" disabled={loading || refreshing || search.trim() !== query || !tickets.length} onClick={exportTickets}><ArrowDownToLine size={17} />Exporter cette page <span className={styles.exportSuffix}>CSV</span></button>
        </div></div>
        {canDelete && <div className={styles.viewSwitch} aria-label="Liste des demandes">
          <button type="button" aria-pressed={view === 'active'} onClick={() => { setView('active'); resetFilters() }}><Inbox size={16} />Demandes</button>
          <button type="button" aria-pressed={view === 'trash'} onClick={() => { setView('trash'); resetFilters() }}><Trash2 size={16} />Corbeille <span>{metrics.trash}</span></button>
        </div>}
        {view === 'trash' && <p className={styles.trashHint}>Les rendez-vous liés sont masqués dans le planning tant que la demande reste dans la corbeille. La restauration les rend à nouveau visibles.</p>}
        <div className={styles.filters}>
          <div className={styles.searchBox}><Search size={18} /><input aria-label="Rechercher un nom, e-mail, téléphone ou une commune" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} placeholder="Un nom, une commune, un contact…" type="search" /></div>
          <label className={styles.filterSelect}><span>Statut</span><select aria-label="Filtrer par statut" value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}><option value="all">Tous les statuts</option><option value="active">Dossiers actifs</option>{ticketStatuses.map(item => <option key={item} value={item}>{statusLabels[item]}</option>)}</select></label>
          <label className={styles.filterSelect}><span>Client</span><select aria-label="Filtrer par type de demande" value={service} onChange={event => { setService(event.target.value); setPage(1) }}><option value="all">Tous les clients</option>{serviceTypes.map(type => <option key={type}>{type}</option>)}</select></label>
        </div>
        <div className={styles.filterSummary}><div><label className={styles.followUpToggle}><input type="checkbox" checked={followUpOnly} onChange={event => { setFollowUpOnly(event.target.checked); setPage(1) }} /><Clock3 size={15} />À relancer{metrics.followUp > 0 && <span>{metrics.followUp}</span>}</label>{filtersActive && <button type="button" className={styles.clearFilters} onClick={resetFilters}><X size={14} />Effacer les filtres</button>}</div>
          <label className={styles.sort}><SlidersHorizontal size={15} /><span className={styles.srOnly}>Trier les demandes</span><select aria-label="Trier les demandes" value={sort} onChange={event => { setSort(event.target.value); setPage(1) }}><option value="recent">Plus récentes</option><option value="oldest">Plus anciennes</option><option value="follow-up">Date de relance</option></select></label>
        </div>
        <div id="ticket-list" className={styles.ticketList} aria-busy={loading || refreshing}>
          {loading ? <div className={styles.skeleton} role="status" aria-label="Chargement des demandes">{[0, 1, 2, 3].map(index => <div key={index}><span /><span /><span /></div>)}<span className={styles.srOnly}>Chargement des demandes…</span></div>
            : tickets.length ? <>
              <div className={styles.tableScroll}><table className={styles.ticketTable}><thead><tr><th scope="col">Client</th><th scope="col">Besoin</th><th scope="col">Avancement</th><th scope="col">Reçue le</th><th scope="col"><span className={styles.srOnly}>Actions</span></th></tr></thead>
                <tbody>{tickets.map(ticket => <tr key={ticket.id}>
                  <td><div className={styles.clientCell}><span className={styles.avatar} aria-hidden="true">{ticket.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span><div><button type="button" className={styles.clientName} onClick={() => setSelectedTicket(ticket)}>{ticket.full_name}</button><span className={styles.city}><MapPin size={13} />{ticket.city}</span></div></div></td>
                  <td><span className={styles.serviceTag}>{ticket.service_type}</span><p className={styles.description}>{ticket.description}</p></td>
                  <td><span className={`${styles.statusBadge} ${styles[`status_${searchText(ticket.status).replace(/ /g, '_')}`] || ''}`}>{statusLabels[ticket.status] || ticket.status}</span>{ticket.follow_up_at && isOpenTicket(ticket) && <span className={`${styles.followUpDate} ${needsFollowUp(ticket, now) ? styles.overdue : ''}`}><Clock3 size={12} />{needsFollowUp(ticket, now) ? 'À relancer' : ticketDate(ticket.follow_up_at)}</span>}</td>
                  <td className={styles.dateCell}>{ticketDate(ticket.created_at)}</td>
                  <td><div className={styles.rowActions}>{canPlan && isOpenTicket(ticket) && <button type="button" className={styles.iconAction} title={`Planifier avec ${ticket.full_name}`} aria-label={`Planifier avec ${ticket.full_name}`} onClick={() => setPlanningTicket(ticket)}><CalendarPlus size={18} /></button>}<button type="button" className={styles.openTicket} aria-label={`Ouvrir la demande de ${ticket.full_name}`} onClick={() => setSelectedTicket(ticket)}>Ouvrir<ArrowRight size={15} /></button></div></td>
                </tr>)}</tbody></table></div>
              <div className={styles.mobileCards}>{tickets.map(ticket => <article key={ticket.id} className={styles.mobileTicket}>
                <div className={styles.mobileTicketHeading}><span className={styles.serviceTag}>{ticket.service_type}</span><span className={`${styles.statusBadge} ${styles[`status_${searchText(ticket.status).replace(/ /g, '_')}`] || ''}`}>{statusLabels[ticket.status] || ticket.status}</span></div>
                <button type="button" className={styles.clientName} onClick={() => setSelectedTicket(ticket)}>{ticket.full_name}</button><span className={styles.city}><MapPin size={13} />{ticket.city}<span aria-hidden="true">·</span>{ticketDate(ticket.created_at)}</span><p className={styles.mobileDescription}>{ticket.description}</p>
                {needsFollowUp(ticket, now) && <p className={styles.overdue}><Clock3 size={14} />À relancer · {ticketDate(ticket.follow_up_at!, true)}</p>}
                <div className={styles.mobileActions}>{canPlan && isOpenTicket(ticket) && <button type="button" className="admin-button secondary" onClick={() => setPlanningTicket(ticket)}><CalendarPlus size={17} />Planifier</button>}<button className="admin-button" type="button" aria-label={`Ouvrir la demande de ${ticket.full_name}`} onClick={() => setSelectedTicket(ticket)}>Voir la demande<ArrowRight size={16} /></button></div>
              </article>)}</div>
              <div className={styles.pagination}>
                <p className={styles.resultCount} aria-live="polite">{(page - 1) * limit + 1}–{(page - 1) * limit + tickets.length} sur {totalCount} demande{totalCount > 1 ? 's' : ''}{filtersActive ? ' correspondant aux filtres' : ''}</p>
                <nav aria-label="Pagination des demandes"><button className="admin-button secondary" type="button" disabled={refreshing || page <= 1} onClick={() => setPage(current => current - 1)} aria-label="Page précédente"><ChevronLeft size={16} /></button><span>Page {page} / {Math.max(1, Math.ceil(totalCount / limit))}</span><button className="admin-button secondary" type="button" disabled={refreshing || page * limit >= totalCount} onClick={() => setPage(current => current + 1)} aria-label="Page suivante"><ChevronRight size={16} /></button></nav>
              </div>
            </> : <div className={styles.emptyState}><span><Inbox size={28} /></span><h3>{filtersActive ? 'Aucune demande ne correspond' : view === 'trash' ? 'La corbeille est vide' : 'Votre prochaine demande commence ici'}</h3><p>{filtersActive ? 'Essayez un autre nom ou élargissez les filtres.' : view === 'trash' ? 'Les demandes retirées de votre carnet seront conservées ici jusqu’à leur restauration ou leur suppression définitive.' : 'Les demandes envoyées depuis votre site apparaîtront ici. Vous pouvez aussi ajouter celles reçues par téléphone.'}</p>{filtersActive ? <button type="button" className="admin-button secondary" onClick={resetFilters}>Réinitialiser les filtres</button> : canCreate && view === 'active' && <button type="button" className="admin-button" onClick={() => setCreating(true)}><Plus size={17} />Ajouter une demande</button>}</div>}
        </div>
      </section>
      <p className={styles.footerTip}><Mail size={15} />Les notes et relances restent internes. Aucun message n’est envoyé automatiquement à vos clients.</p>
      <TicketDetails ticket={selectedTicket} canEdit={canEdit} canPlan={canPlan} canDelete={canDelete} onChanged={message => { setSelectedTicket(null); setNotice(message); void fetchTickets(); window.dispatchEvent(new Event('appointment-planned')) }} onClose={() => setSelectedTicket(null)} onSaved={savedTicket} onPlan={ticket => { setSelectedTicket(null); setPlanningTicket(ticket) }} />
      <TicketPlanning ticket={planningTicket} onClose={() => setPlanningTicket(null)} onPlanned={() => { setNotice('Le rendez-vous a été ajouté au planning.'); window.dispatchEvent(new Event('ticket-planned')); window.dispatchEvent(new Event('appointment-planned')) }} />
      <TicketCreate open={creating} onClose={() => setCreating(false)} onCreated={createdTicket} />
    </div>
  )
}
