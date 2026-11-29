'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export interface AuthUser { id: string; email: string; role?: string }
interface SessionState {
  user: AuthUser | null; permissions: string[]; expiresAt: number | null;
  loading: boolean; error: string | null;
}
const emptyState: SessionState = { user: null, permissions: [], expiresAt: null, loading: true, error: null }
let state = emptyState
const listeners = new Set<(value: SessionState) => void>()
let pending: Promise<void> | null = null
let refreshTimer: ReturnType<typeof setTimeout> | undefined
function publish(value: SessionState) { state = value; listeners.forEach(listener => listener(value)) }
function schedule(delay: number) {
  clearTimeout(refreshTimer)
  if (listeners.size) refreshTimer = setTimeout(() => { void checkSession(true) }, delay)
}
// One refresh operation is shared by all mounted admin components.
async function checkSession(refresh = false): Promise<void> {
  if (pending) return pending
  pending = (async () => {
    try {
      let response: Response
      if (refresh) {
        const renewed = await fetch('/api/auth/refresh', { method: 'POST' })
        if (renewed.status === 401) { publish({ ...emptyState, loading: false }); return }
        if (!renewed.ok) throw new Error('refresh')
      }
      response = await fetch('/api/auth/me', { cache: 'no-store' })
      if (response.status === 401 && !refresh) {
        const renewed = await fetch('/api/auth/refresh', { method: 'POST' })
        if (renewed.ok) response = await fetch('/api/auth/me', { cache: 'no-store' })
        else if (renewed.status !== 401) throw new Error('refresh')
      }
      if (response.status === 401) { publish({ ...emptyState, loading: false }); return }
      if (!response.ok) throw new Error('session')
      const data = await response.json()
      publish({ user: data.user, permissions: data.permissions || [], expiresAt: data.expiresAt,
        loading: false, error: null })
      schedule(Math.max(30000, data.expiresAt - Date.now() - 120000))
    } catch {
      publish({ ...state, loading: false, error: 'Connexion au serveur indisponible. Nouvelle tentative dans 30 secondes.' })
      schedule(30000)
    } finally { pending = null }
  })()
  return pending
}

export function useAuth() {
  const [session, setSession] = useState(state)
  const router = useRouter()
  useEffect(() => {
    listeners.add(setSession)
    void checkSession()
    const onVisible = () => { if (document.visibilityState === 'visible') void checkSession() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      listeners.delete(setSession)
      document.removeEventListener('visibilitychange', onVisible)
      if (!listeners.size) clearTimeout(refreshTimer)
    }
  }, [])
  const logout = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('logout')
      clearTimeout(refreshTimer)
      publish({ ...emptyState, loading: false })
      router.push('/login')
      router.refresh()
    } catch { publish({ ...state, error: 'La déconnexion a échoué. Réessayez.' }) }
  }, [router])
  return { user: session.user, permissions: session.permissions, loading: session.loading,
    error: session.error, logout, isAuthenticated: !!session.user,
    isAdmin: session.user?.role === 'admin', isModerator: ['admin', 'moderator'].includes(session.user?.role || ''),
    tokenExpiresAt: session.expiresAt }
}
