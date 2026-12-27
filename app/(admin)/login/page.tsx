'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, CalendarDays, ClipboardList, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { AdminBrand } from '@/components/admin/AdminFrame'

// Seule destination autorisée en dehors du tableau de bord : jamais une adresse libre.
const destination = () => new URLSearchParams(window.location.search).get('next') === '/app' ? '/app' : '/dashboard'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const router = useRouter()
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' })
        if (response.ok) {
          const data = await response.json()
          if (active && data.permissions?.includes('view:admin')) router.replace(destination())
        }
      } catch { /* Keep the login form available when the session check fails. */ }
      finally { if (active) setChecking(false) }
    })()
    return () => { active = false }
  }, [router])
  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true); setError(null)
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }), credentials: 'include' })
      const result = await response.json()
      if (!response.ok) {
        setError(response.status === 429 ? 'Trop de tentatives. Veuillez réessayer dans 15 minutes.' : response.status === 401 ? 'Adresse e-mail ou mot de passe incorrect.' : result.error || 'La connexion est indisponible. Veuillez réessayer.')
        return
      }
      router.replace(destination()); router.refresh()
    } catch { setError('Connexion au serveur impossible. Vérifiez votre connexion et réessayez.') }
    finally { setLoading(false) }
  }
  return <main className="admin-login">
    <section className="admin-login-story" aria-label="Chiussi Services Numériques"><Link href="/" className="admin-brand-link" aria-label="Chiussi — accueil"><AdminBrand /></Link><div className="admin-login-intro"><span className="admin-eyebrow">Votre activité, au même endroit</span><h2>Plus de clarté.<br /><span>Place au terrain.</span></h2><p>Retrouvez vos demandes, préparez vos interventions et gardez le fil avec vos clients.</p><div className="admin-login-chips"><span><ClipboardList size={15} aria-hidden="true" />Demandes clients</span><span><CalendarDays size={15} aria-hidden="true" />Planning</span></div></div><p className="admin-login-story-footer">La Garde-Freinet · Golfe de Saint-Tropez</p></section>
    <section className="admin-login-form-side"><Link href="/" className="admin-login-return"><ArrowLeft size={15} aria-hidden="true" />Retour au site</Link><div className="admin-login-form-wrap"><span className="admin-brand-mark"><LockKeyhole size={21} aria-hidden="true" /></span><h1>Bienvenue dans votre espace.</h1><p>Connectez-vous pour gérer votre activité.</p><form onSubmit={handleLogin} aria-busy={checking || loading}>
      <label className="admin-field" htmlFor="email">Adresse e-mail<input id="email" name="email" required type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} aria-describedby={error ? 'login-error' : undefined} /></label>
      <label className="admin-field" htmlFor="password">Mot de passe<span className="admin-password"><input id="password" name="password" required type={visible ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} aria-describedby={error ? 'login-error' : undefined} /><button type="button" aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button></span></label>
      {error && <div id="login-error" role="alert" className="admin-alert">{error}</div>}
      <button className="admin-button" disabled={loading || checking}>{checking ? 'Vérification de la session…' : loading ? 'Connexion en cours…' : <>Se connecter <ArrowRight size={17} aria-hidden="true" /></>}</button>
    </form><p className="admin-login-help"><ShieldCheck size={15} aria-hidden="true" />Espace réservé aux comptes autorisés de Chiussi Services Numériques.</p></div></section>
  </main>
}
