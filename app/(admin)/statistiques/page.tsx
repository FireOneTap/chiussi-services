'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, CalendarDays, LineChart, CheckCheck, ClipboardList, Mail, MousePointer2, Phone, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react'
import { conversionEvents, conversionLabels } from '@/lib/conversions'
import styles from './statistiques.module.css'

type ConversionEvent = typeof conversionEvents[number]
type Count = { event: string; total: number | string }
const metrics = [
  { event: 'call_click', icon: Phone, detail: 'Ouvertures du numéro de téléphone' },
  { event: 'quote_click', icon: MousePointer2, detail: 'Clics pour demander un devis' },
  { event: 'email_click', icon: Mail, detail: 'Ouvertures de la messagerie' },
  { event: 'form_submit_success', icon: CheckCheck, detail: 'Envois du formulaire réussis' },
  { event: 'form_start', icon: ClipboardList, detail: 'Premières saisies dans le formulaire' },
  { event: 'form_submit_error', icon: AlertTriangle, detail: 'Tentatives d’envoi ayant échoué' },
] as const
const contactEvents: ConversionEvent[] = ['call_click', 'quote_click', 'email_click', 'form_submit_success']

export default function StatisticsPage() {
  const [counts, setCounts] = useState<Count[]>([])
  const [since, setSince] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const fetchCounts = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/conversions', { cache: 'no-store', signal })
      if (!response.ok) throw new Error(response.status === 401 ? 'Votre session a expiré. Reconnectez-vous pour consulter les statistiques.' : 'Les statistiques sont momentanément indisponibles.')
      const data = await response.json()
      if (signal?.aborted) return
      setCounts(data.counts)
      setSince(data.since)
      setUpdatedAt(new Date())
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : 'Connexion indisponible.')
    } finally { if (!signal?.aborted) setLoading(false) }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    void fetchCounts(controller.signal)
    return () => controller.abort()
  }, [fetchCounts])
  const totals = useMemo(() => Object.fromEntries(conversionEvents.map(event => [event, counts.filter(row => row.event === event).reduce((sum, row) => sum + Number(row.total), 0)])) as Record<ConversionEvent, number>, [counts])
  const highestContactCount = Math.max(1, ...contactEvents.map(event => totals[event]))
  const hasData = Object.values(totals).some(total => total > 0)
  const formatNumber = (value: number) => new Intl.NumberFormat('fr-FR').format(value)

  return <>
    <div className="admin-page-heading"><div><h1>Les contacts depuis votre site</h1><p>Repérez les actions qui rapprochent vos visiteurs d’une prise de contact.</p></div><button className="admin-button secondary" disabled={loading} onClick={() => void fetchCounts()}><RefreshCw size={17} />Actualiser</button></div>
    <div className={styles.period}><span><CalendarDays size={17} />Les 30 derniers jours{since && ` · depuis le ${new Date(`${since}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}</span><span><ShieldCheck size={15} />Visiteurs ayant accepté la mesure</span></div>
    {error && <div role="alert" className="admin-alert">{error}</div>}
    {loading && !updatedAt ? <div className="admin-panel admin-empty" role="status">Chargement des statistiques…</div> : error && !updatedAt ? <div className="admin-panel admin-empty"><LineChart size={32} /><h2>Impossible de charger les chiffres</h2><p>Réessayez dans un instant.</p><button className="admin-button secondary" onClick={() => void fetchCounts()}>Réessayer</button></div> : <>
      <div className={styles.metrics} aria-busy={loading}>
        {metrics.map(metric => <section key={metric.event} className={`admin-panel ${styles.metric} ${metric.event === 'form_submit_success' ? styles.highlight : ''}`}>
          <div className={styles.metricTop}><span className={styles.icon}><metric.icon size={20} aria-hidden="true" /></span><h2>{conversionLabels[metric.event]}</h2></div>
          <p className={styles.value}>{formatNumber(totals[metric.event])}</p><p className={styles.detail}>{metric.detail}</p>
        </section>)}
      </div>
      <div className={styles.lowerGrid}>
        <section className={`admin-panel ${styles.chart}`} aria-labelledby="contact-chart-title"><div className={styles.sectionHeading}><div><h2 id="contact-chart-title">Les façons de vous contacter</h2><p>Nombre d’actions enregistrées sur la période.</p></div><LineChart size={21} /></div>
          {!hasData && <p className={styles.emptyNote}>Les premières actions apparaîtront ici lorsqu’un visiteur ayant accepté la mesure utilisera vos boutons de contact.</p>}
          <div className={styles.bars}>{contactEvents.map(event => <div key={event} className={styles.barRow}><div><span>{conversionLabels[event]}</span><strong>{formatNumber(totals[event])}</strong></div><div className={styles.barTrack} aria-hidden="true"><span style={{ width: `${(totals[event] / highestContactCount) * 100}%` }} /></div></div>)}</div>
          <p className={styles.chartNote}>Une même personne peut effectuer plusieurs actions. Ces chiffres ne représentent pas un nombre de clients uniques.</p>
        </section>
        <aside className={styles.explanation}><span className={styles.explanationIcon}><ShieldCheck size={23} /></span><h2>Des chiffres à lire avec le bon contexte</h2><p>Le suivi repose sur le choix de vos visiteurs. Ceux qui refusent la mesure peuvent toujours vous appeler ou envoyer une demande.</p><ul><li>Un clic sur « Appeler » ne confirme pas qu’un appel a abouti.</li><li>Les clics sur « Devis » ne sont pas tous suivis d’un envoi.</li><li>Les demandes réellement reçues se trouvent dans votre tableau de bord.</li></ul><Link className="admin-button" href="/dashboard">Voir les demandes clients<ArrowUpRight size={16} /></Link></aside>
      </div>
      <p className={styles.footnote}>Compteurs agrégés, sans profil individuel de visiteur.{updatedAt && ` Mise à jour à ${updatedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`}{error && ' Les chiffres affichés correspondent au dernier chargement réussi.'}</p>
    </>}
  </>
}
