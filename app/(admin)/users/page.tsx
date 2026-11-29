'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight, KeyRound, Mail, RefreshCw, Search, ShieldCheck, Users, X } from 'lucide-react'
import { useAuth } from '@/lib/useAuth'
import styles from './users.module.css'

type Role = 'admin' | 'moderator' | 'user'
interface Account { id: string; email: string; role: Role; createdAt: string; lastSignInAt: string | null }
const roles: Record<Role, { label: string; description: string }> = {
  admin: { label: 'Administrateur', description: 'Gère les demandes, le planning, les statistiques et les droits des utilisateurs.' },
  moderator: { label: 'Collaborateur', description: 'Consulte et met à jour les demandes, le planning et les statistiques. Ne gère pas les accès.' },
  user: { label: 'Utilisateur', description: 'N’a pas accès à l’espace de gestion ni aux données des clients.' },
}
function dateLabel(value: string | null) {
  if (!value) return 'Aucune connexion'
  return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function UsersPage() {
  const { user, isAdmin, loading: authLoading } = useAuth()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Account | null>(null)
  const [role, setRole] = useState<Role>('user')
  const [saving, setSaving] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const requestNumber = useRef(0)

  const fetchUsers = useCallback(async () => {
    const requestId = ++requestNumber.current
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/users?page=${page}&limit=20`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Impossible de charger les utilisateurs.')
      if (requestId !== requestNumber.current) return
      setAccounts(data.users)
      setHasNext(data.pagination?.hasNextPage || false)
    } catch (cause) {
      if (requestId === requestNumber.current) setError(cause instanceof Error ? cause.message : 'Connexion indisponible.')
    } finally { if (requestId === requestNumber.current) setLoading(false) }
  }, [page])

  useEffect(() => {
    if (!authLoading && isAdmin) void fetchUsers()
    return () => { ++requestNumber.current }
  }, [authLoading, isAdmin, fetchUsers])
  useEffect(() => {
    if (selected) dialog.current?.showModal()
    else dialog.current?.close()
  }, [selected])
  const filtered = useMemo(() => accounts.filter(account => account.email.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr'))), [accounts, search])
  const editRole = (account: Account) => { setSelected(account); setRole(account.role); setDialogError(null); setSuccess(null) }
  const saveRole = async () => {
    if (!selected || saving || role === selected.role) return
    setSaving(true)
    setDialogError(null)
    try {
      const response = await fetch(`/api/admin/users/${selected.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Impossible de modifier cet accès.')
      setSuccess(`L’accès de ${selected.email} a été mis à jour.`)
      setSelected(null)
      await fetchUsers()
    } catch (cause) { setDialogError(cause instanceof Error ? cause.message : 'La modification a échoué.') }
    finally { setSaving(false) }
  }

  if (!authLoading && !isAdmin) return <div className="admin-panel admin-empty"><ShieldCheck size={32} /><h1>Accès réservé</h1><p>Seul un administrateur peut gérer les droits des utilisateurs.</p><Link href="/dashboard" className="admin-button">Retour aux demandes</Link></div>

  return <>
    <div className="admin-page-heading"><div><h1>Les accès à votre espace</h1><p>Gardez la maîtrise des personnes qui peuvent gérer votre activité.</p></div><button className="admin-button secondary" disabled={loading} onClick={() => void fetchUsers()}><RefreshCw size={17} />Actualiser</button></div>
    {error && <p role="alert" className="admin-alert">{error}</p>}
    {success && <p role="status" className={styles.success}><Check size={17} />{success}</p>}
    <section className={`admin-panel ${styles.accounts}`} aria-label="Utilisateurs et accès" aria-busy={loading}>
      <div className={styles.panelHeading}><div><Users size={20} /><h2>Utilisateurs</h2>{!loading && <span>{accounts.length} sur cette page</span>}</div><label className={styles.search}><Search size={17} aria-hidden="true" /><input className="admin-field" aria-label="Rechercher un e-mail sur cette page" placeholder="Rechercher sur cette page" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
      {loading ? <p role="status" className="admin-empty">Chargement des accès…</p> : !filtered.length ? <div className="admin-empty"><Users size={30} /><h3>{search ? 'Aucun e-mail correspondant' : 'Aucun utilisateur sur cette page'}</h3><p>{search ? 'Essayez une autre recherche ou une autre page.' : 'Les comptes existants apparaîtront ici.'}</p></div> : <div className={styles.accountList}>
        {filtered.map(account => <article className={styles.account} key={account.id}>
          <div className={styles.identity}><div className={styles.avatar} aria-hidden="true">{(account.email[0] || 'U').toUpperCase()}</div><div><h3>{account.email || 'Adresse non renseignée'}{account.id === user?.id && <span className={styles.you}>Vous</span>}</h3><p><Mail size={13} />Compte créé le {dateLabel(account.createdAt)}</p></div></div>
          <div className={styles.role}><span className={`${styles.roleBadge} ${account.role === 'admin' ? styles.adminRole : ''}`}><ShieldCheck size={14} />{roles[account.role].label}</span><p>Dernière connexion : {dateLabel(account.lastSignInAt)}</p></div>
          {account.id === user?.id ? <span className={styles.ownAccess}>Votre accès est protégé</span> : <button type="button" className="admin-button secondary" onClick={() => editRole(account)}><KeyRound size={15} />Modifier l’accès</button>}
        </article>)}
      </div>}
      <div className={styles.pagination}><span>Page {page} · 20 comptes maximum par page</span><div><button className="admin-button secondary" disabled={page === 1 || loading} onClick={() => { setPage(value => value - 1); setSearch('') }}><ChevronLeft size={17} />Précédente</button><button className="admin-button secondary" disabled={!hasNext || loading} onClick={() => { setPage(value => value + 1); setSearch('') }}>Suivante<ChevronRight size={17} /></button></div></div>
    </section>
    <section className={styles.permissions} aria-labelledby="roles-heading"><h2 id="roles-heading">À chaque rôle, le bon niveau d’accès</h2><div>{(Object.keys(roles) as Role[]).map(item => <article key={item}><ShieldCheck size={22} /><h3>{roles[item].label}</h3><p>{roles[item].description}</p></article>)}</div></section>
    <dialog ref={dialog} aria-labelledby="role-dialog-title" className={`admin-dialog ${styles.dialog}`} onCancel={event => { if (saving) event.preventDefault(); else setSelected(null) }} onClose={() => setSelected(null)}>
      {selected && <><div className={styles.dialogHeading}><h2 id="role-dialog-title">Modifier un accès</h2><button className="admin-button secondary" disabled={saving} onClick={() => setSelected(null)} aria-label="Fermer la modification"><X size={18} /></button></div><p className={styles.targetEmail}>{selected.email}</p><label className={styles.roleLabel} htmlFor="account-role">Nouveau rôle<select id="account-role" className="admin-field" value={role} onChange={event => setRole(event.target.value as Role)} disabled={saving}>{(Object.keys(roles) as Role[]).map(item => <option value={item} key={item}>{roles[item].label}</option>)}</select></label><p className={styles.roleExplanation}>{roles[role].description}</p><p className={styles.changeSummary}>{role === selected.role ? 'Sélectionnez un rôle différent pour modifier cet accès.' : `Vous confirmez le passage de « ${roles[selected.role].label} » à « ${roles[role].label} ».`}</p>{dialogError && <p role="alert" className="admin-alert">{dialogError}</p>}<div className={styles.dialogActions}><button className="admin-button" disabled={saving || role === selected.role} onClick={() => void saveRole()}>{saving ? 'Enregistrement…' : 'Confirmer la modification'}</button><button className="admin-button secondary" disabled={saving} onClick={() => setSelected(null)}>Annuler</button></div></>}
    </dialog>
  </>
}
