'use client'
import { useCallback, useEffect, useState } from 'react'

export class RequestError extends Error { constructor(public status: number, message: string) { super(message) } }
const offline = 'Pas de connexion. Rien n’est perdu : réessayez quand le réseau revient.'

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  const send = () => fetch('/api/app/' + path, { method, cache: 'no-store', ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
  try {
    response = await send()
    // La session dure peu : on la renouvelle une fois, puis on recommence.
    if (response.status === 401 && (await fetch('/api/auth/refresh', { method: 'POST' })).ok) response = await send()
  } catch { throw new RequestError(0, offline) }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = data.errors && Object.values(data.errors as Record<string, string>)[0]
    throw new RequestError(response.status, detail || data.error || 'Une erreur est survenue. Réessayez.')
  }
  return data as T
}
export function useLoad<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let active = true
    api<T>(path).then(data => { if (active) setState({ path, data }) },
      (error: Error) => { if (active) setState(old => ({ path, data: old.path === path ? old.data : undefined, error: error.message })) })
    return () => { active = false }
  }, [path, turn])
  const reload = useCallback(() => setTurn(value => value + 1), [])
  // Une autre fiche en cours de chargement ne doit jamais montrer les données de la précédente.
  return { data: state.path === path ? state.data : undefined, error: state.path === path ? state.error : undefined, reload }
}
/** Un envoi à la fois, avec son message d’erreur. */
export function useSend() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true); setError('')
    try { await work() } catch (reason) { setError(reason instanceof Error ? reason.message : 'Une erreur est survenue.') } finally { setBusy(false) }
  }
  return { busy, error, setError, send }
}
