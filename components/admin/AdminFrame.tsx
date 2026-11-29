'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, CalendarDays, BarChart3, ClipboardList, LogOut, Menu, Monitor, ShieldCheck, Users, X } from 'lucide-react'
import { useAuth } from '@/lib/useAuth'

const links = [
  { href: '/dashboard', label: 'Demandes clients', icon: ClipboardList },
  { href: '/planning', label: 'Planning', icon: CalendarDays },
  { href: '/statistiques', label: 'Statistiques', icon: BarChart3 },
  { href: '/users', label: 'Équipe et accès', icon: Users },
]
export function AdminBrand() {
  return <span className="admin-brand"><span className="admin-brand-mark" aria-hidden="true"><Monitor size={23} /></span><span><strong>CHIUSSI<span>.</span></strong><small>Services Numériques</small></span></span>
}
export default function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return <div className="admin-root">{pathname === '/login' ? children : <AuthenticatedAdmin>{children}</AuthenticatedAdmin>}</div>
}
function AuthenticatedAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, permissions, loading, error, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)
  const menu = useRef<HTMLDialogElement>(null)
  const allowed = permissions.includes('view:admin')
  useEffect(() => { if (!loading && !error && (!user || !allowed)) router.replace('/login') }, [loading, error, user, allowed, router])
  useEffect(() => { menu.current?.close() }, [pathname])
  const onLogout = async () => { setLoggingOut(true); await logout(); setLoggingOut(false) }
  const visibleLinks = links.filter(link => link.href !== '/users' || permissions.includes('manage:users'))
  const navigation = <>
    <Link className="admin-brand-link" href="/dashboard" aria-label="Chiussi — demandes clients"><AdminBrand /></Link>
    <div className="admin-nav-label">Votre espace de travail</div>
    <nav aria-label="Administration" className="admin-nav">{visibleLinks.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} onClick={() => menu.current?.close()}><Icon size={19} aria-hidden="true" /><span>{label}</span>{pathname === href && <i aria-hidden="true" />}</Link>)}</nav>
    <div className="admin-sidebar-bottom"><Link href="/" className="admin-site-link"><ArrowUpRight size={18} aria-hidden="true" />Voir le site public</Link><div className="admin-account"><span className="admin-avatar" aria-hidden="true">{user?.email?.slice(0, 1).toUpperCase() || 'C'}</span><div><strong>{user?.role === 'admin' ? 'Administrateur' : 'Collaborateur'}</strong><small title={user?.email}>{user?.email}</small></div></div><button className="admin-logout" onClick={onLogout} disabled={loggingOut}><LogOut size={17} aria-hidden="true" />{loggingOut ? 'Déconnexion…' : 'Se déconnecter'}</button></div>
  </>
  if (loading || (!error && (!user || !allowed))) return <main className="admin-loading"><span className="admin-brand-mark"><Monitor aria-hidden="true" /></span><p role="status">Ouverture de votre espace…</p></main>
  if (!user || !allowed) return <main className="admin-loading"><div className="admin-panel"><h1>Connexion momentanément indisponible</h1><p role="alert">{error || 'Votre compte ne dispose pas des accès nécessaires.'}</p><button className="admin-button" onClick={() => window.location.reload()}>Réessayer</button><Link className="admin-button secondary" href="/login">Retour à la connexion</Link></div></main>
  return <div className="admin-shell">
    <a href="#admin-content" className="admin-skip">Aller au contenu</a>
    <aside className="admin-sidebar">{navigation}</aside>
    <dialog ref={menu} aria-label="Menu de l’administration" className="admin-mobile-menu" onClick={event => { if (event.target === event.currentTarget) menu.current?.close() }}><button className="admin-menu-close" aria-label="Fermer le menu" onClick={() => menu.current?.close()}><X size={23} /></button>{navigation}</dialog>
    <div className="admin-workspace"><header className="admin-topbar"><div className="admin-topbar-left"><button className="admin-menu-toggle" aria-label="Ouvrir le menu" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}><Menu size={23} /></button><span className="admin-topbar-label">Espace professionnel <span>/</span> <strong>{visibleLinks.find(link => link.href === pathname)?.label || 'Administration'}</strong></span></div><span className="admin-access-label"><ShieldCheck size={16} aria-hidden="true" />Accès privé</span></header>
      <main id="admin-content" tabIndex={-1} className="admin-content">{error && <div className="admin-alert" role="alert">{error}</div>}{children}</main>
      <footer className="admin-footer"><span>Chiussi Services Numériques</span><span>La Garde-Freinet · Golfe de Saint-Tropez</span></footer>
    </div>
  </div>
}
