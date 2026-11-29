import 'server-only'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { createHmac } from 'node:crypto'
import { createServiceClient } from '@/lib/server/supabase'

interface LimitResult { success: boolean; limit: number; remaining: number; resetTime: number; fallback?: boolean }
const limits = new Map<string, { count: number; reset: number }>()
const MAX_KEYS = 10000
let retryRedisAt = 0
const providers = new Map<string, Ratelimit>()
function memoryLimit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now()
  for (const [entryKey, entry] of limits) if (entry.reset <= now) limits.delete(entryKey)
  const entry = limits.get(key)
  if (!entry && limits.size >= MAX_KEYS) {
    return { success: false, limit, remaining: 0, resetTime: now + windowMs, fallback: true }
  }
  const current = entry || { count: 0, reset: now + windowMs }
  const success = current.count < limit
  if (success) current.count++
  limits.set(key, current)
  return { success, limit, remaining: Math.max(0, limit - current.count), resetTime: current.reset, fallback: true }
}
export async function checkRateLimit(namespace: string, identifier: string, limit: number, windowMs: number): Promise<LimitResult> {
  // Daily keyed hash: the database never receives a plain IP or a reusable visitor identifier.
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || 'local-development-only'
  const key = namespace + ':' + createHmac('sha256', secret).update(new Date().toISOString().slice(0, 10) + ':' + identifier).digest('hex')
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (url && token && Date.now() >= retryRedisAt) {
    try {
      const configKey = namespace + ':' + limit + ':' + windowMs
      let provider = providers.get(configKey)
      if (!provider) {
        provider = new Ratelimit({ redis: new Redis({ url, token, retry: { retries: 0 } }),
          limiter: Ratelimit.slidingWindow(limit, (Math.ceil(windowMs / 1000) + ' s') as `${number} s`),
          timeout: 2500, analytics: false, prefix: 'chiussi:limit' })
        providers.set(configKey, provider)
      }
      const result = await provider.limit(key)
      if (result.reason === 'timeout') throw new Error('Limiter timeout')
      return { success: result.success, limit: result.limit, remaining: result.remaining, resetTime: result.reset }
    } catch { retryRedisAt = Date.now() + 30000 }
  }
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { data, error } = await createServiceClient().rpc('consume_request_limit', {
        p_key: key, p_limit: limit, p_window_seconds: Math.ceil(windowMs / 1000),
      })
      if (error || !data || typeof data.success !== 'boolean') throw new Error('Limiter unavailable')
      return { success: data.success, limit, remaining: data.remaining, resetTime: data.resetTime }
    } catch {
      // Fail closed when the shared protection cannot be reached in production.
      if (process.env.NODE_ENV === 'production') return { success: false, limit, remaining: 0, resetTime: Date.now() + 30000 }
    }
  }
  // Only for a development setup without the shared database.
  return memoryLimit(key, limit, windowMs)
}
export function checkTicketRateLimit(ip: string) { return checkRateLimit('tickets', ip, 5, 3600000) }
export function checkLoginRateLimit(ip: string) { return checkRateLimit('login', ip, 5, 900000) }
