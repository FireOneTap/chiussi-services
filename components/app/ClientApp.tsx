'use client'
import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, CalendarRange, Users, Wallet } from 'lucide-react'
import { useAuth } from '@/lib/useAuth'
import { ClientForm, PaymentForm, VisitForm } from './Forms'
import { Complete } from './Complete'
import { MessageScreen, MonthScreen, UpcomingScreen } from './Overview'
import { ClientScreen, ClientsScreen, DayScreen } from './Screens'

/** Adresses : #jour, #jour/2027-01-09, #avenir, #mois/2027-01, #clients, #client/ID, #client/ID/modifier… Le bouton Retour du téléphone fonctionne donc. */
export type Go = (path: string, message?: string) => void

export default function ClientApp() {
  const { permissions, loading, error, isAuthenticated, logout } = useAuth()
  const [path, setPath] = useState('jour')
  const [toast, setToast] = useState('')
  useEffect(() => {
    const read = () => { setPath(decodeURIComponent(window.location.hash.slice(1)) || 'jour'); window.scrollTo(0, 0) }
    read(); window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  useEffect(() => { if (!loading && !error && !isAuthenticated) window.location.replace('/login?next=/app') }, [loading, error, isAuthenticated])
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4000); return () => clearTimeout(timer) }, [toast])
  const go: Go = useCallback((next, message) => {
    setToast(message || '')
    if (message) { window.location.replace('#' + next) } else window.location.hash = next
  }, [])
  if (loading || !isAuthenticated) return <main className="ga-page"><p className="ga-body ga-empty" role="status">{error || 'Ouverture…'}</p></main>
  if (!permissions.includes('manage:clients')) return <main className="ga-page"><div className="ga-body"><h1>Accès réservé</h1><p>Ce compte ne peut pas ouvrir les fiches clients.</p></div></main>

  const [screen, id = '', action, visitId = ''] = path.split('/')
  const uuid = /^[0-9a-f-]{36}$/i.test(id)
  let view = <DayScreen key={id} day={/^\d{4}-\d\d-\d\d$/.test(id) ? id : undefined} go={go} logout={logout} />
  if (screen === 'clients') view = <ClientsScreen go={go} />
  else if (screen === 'avenir') view = <UpcomingScreen go={go} />
  else if (screen === 'mois') view = <MonthScreen key={id} month={/^20\d\d-(0[1-9]|1[0-2])$/.test(id) ? id : undefined} go={go} />
  else if (screen === 'nouveau') view = <ClientForm go={go} />
  else if (screen === 'client' && uuid) {
    const props = { id, go }
    if (action === 'modifier') view = <ClientForm key={path} {...props} />
    else if (action === 'visite') view = <VisitForm key={path} {...props} visitId={visitId} />
    else if (action === 'paiement') view = <PaymentForm key={path} {...props} />
    else if (action === 'message') view = <MessageScreen key={path} {...props} />
    else if (action === 'terminer') view = <Complete key={path} {...props} visitId={visitId} />
    else view = <ClientScreen key={path} {...props} notify={setToast} />
  }
  const tab = screen === 'clients' || screen === 'client' || screen === 'nouveau' ? 'clients' : screen === 'avenir' || screen === 'mois' ? screen : 'jour'
  return <>
    {view}
    {toast && <p className="ga-toast" role="status">{toast}</p>}
    <nav className="ga-nav" aria-label="Application">
      <button onClick={() => go('jour')} aria-current={tab === 'jour' ? 'page' : undefined}><CalendarDays size={23} aria-hidden="true" />Aujourd’hui</button>
      <button onClick={() => go('avenir')} aria-current={tab === 'avenir' ? 'page' : undefined}><CalendarRange size={23} aria-hidden="true" />À venir</button>
      <button onClick={() => go('clients')} aria-current={tab === 'clients' ? 'page' : undefined}><Users size={23} aria-hidden="true" />Clients</button>
      <button onClick={() => go('mois')} aria-current={tab === 'mois' ? 'page' : undefined}><Wallet size={23} aria-hidden="true" />Mois</button>
    </nav>
  </>
}
