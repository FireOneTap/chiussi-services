'use client'
import { useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/next'
import Link from 'next/link'
import { conversionEvents, conversionPages } from '@/lib/conversions'
import styles from './ConversionConsent.module.css'

const key = 'chiussi-measurement-choice-v1'
const maxAge = 180 * 86400000
type Choice = 'accepted' | 'refused'
function readChoice(): Choice | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return value && Date.now() - value.at < maxAge && ['accepted','refused'].includes(value.choice) ? value.choice : null
  } catch { return null }
}
export function MeasurementPreferences() {
  return <button type="button" className={styles.preferences} onClick={() => window.dispatchEvent(new Event('chiussi:preferences'))}>Préférences de mesure</button>
}
export default function ConversionConsent() {
  const [open,setOpen] = useState(false)
  const [analyticsEnabled,setAnalyticsEnabled] = useState(false)
  useEffect(() => {
    setOpen(!readChoice())
    setAnalyticsEnabled(readChoice() === 'accepted')
    const show = () => setOpen(true)
    const recent = new Map<string,number>()
    function collect(raw: Event) {
      if (readChoice() !== 'accepted') return
      const detail = (raw as CustomEvent).detail
      if (!detail || !(conversionEvents as readonly string[]).includes(detail.event)) return
      const page = (conversionPages as readonly string[]).includes(window.location.pathname) ? window.location.pathname : '/'
      const placement = ['header','hero','page','bottom_cta','footer','mobile_sticky','form','service','tarifs'].includes(detail.placement) ? detail.placement : 'other'
      const dedup = `${detail.event}:${placement}:${page}`
      if (Date.now() - (recent.get(dedup) || 0) < 1000) return
      recent.set(dedup,Date.now())
      // Only fixed event/page labels leave the browser. No text fields, URL queries or visitor ID.
      void fetch('/api/conversions',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({event:detail.event,placement,page,consent:true})}).catch(() => {})
    }
    window.addEventListener('chiussi:preferences',show)
    window.addEventListener('chiussi:conversion',collect)
    return () => { window.removeEventListener('chiussi:preferences',show); window.removeEventListener('chiussi:conversion',collect) }
  },[])
  function choose(choice: Choice) {
    try { localStorage.setItem(key,JSON.stringify({choice,at:Date.now()})) } catch { /* Without storage, measurement stays off. */ }
    setOpen(false)
    setAnalyticsEnabled(choice === 'accepted')
  }
  return <> {analyticsEnabled && <Analytics mode="production" beforeSend={(event) => {
    // Consent may be revoked after the analytics script has already loaded.
    if (readChoice() !== 'accepted') return null
    try {
      const url = new URL(event.url)
      // Restrict measurements to the public pages and drop query strings and fragments.
      if (!(conversionPages as readonly string[]).includes(url.pathname)) return null
      return { ...event, url: `${url.origin}${url.pathname}` }
    } catch { return null }
  }} />} {open ? <aside className={styles.banner} aria-label="Choix de la mesure des contacts"><strong>Nous aider à améliorer ce site ?</strong><p>Avec votre accord, nous mesurons la fréquentation des pages publiques avec Vercel Analytics et comptons les clics de contact et demandes envoyées. Aucun contenu de formulaire n’est envoyé aux statistiques. Votre choix reste modifiable en bas de page. <Link href="/mentions#confidentialite">En savoir plus</Link></p><div className={styles.actions}><button onClick={() => choose('refused')}>Refuser</button><button onClick={() => choose('accepted')}>Accepter</button></div></aside> : null}</>
}
