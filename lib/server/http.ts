import 'server-only'
import { NextRequest, NextResponse } from 'next/server'
import { isIP } from 'node:net'
import { z } from 'zod'

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}
export function apiError(error: unknown) {
  if (error instanceof ApiError) return json({ error: error.message }, error.status)
  if (error instanceof z.ZodError) {
    const errors = Object.fromEntries(error.issues.map(issue => [issue.path.join('.'), issue.message]))
    return json({ error: 'Vérifiez les informations saisies.', errors }, 400)
  }
  return json({ error: 'Service momentanément indisponible. Réessayez ou appelez le 06 62 04 38 91.' }, 503)
}
export function requireSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const fetchSite = request.headers.get('sec-fetch-site')
  if (!origin || origin === 'null' || (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none')) {
    throw new ApiError(403, 'Origine de la demande refusée.')
  }
  try {
    if (new URL(origin).origin !== request.nextUrl.origin) throw new Error('origin')
  } catch { throw new ApiError(403, 'Origine de la demande refusée.') }
}
export async function readJson(request: NextRequest, maxBytes = 16384): Promise<unknown> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new ApiError(415, 'Format de demande non pris en charge.')
  }
  if (Number(request.headers.get('content-length')) > maxBytes) throw new ApiError(413, 'Demande trop volumineuse.')
  const reader = request.body?.getReader()
  if (!reader) throw new ApiError(400, 'Demande vide.')
  const chunks: Uint8Array[] = []
  let size = 0
  const timer = setTimeout(() => { void reader.cancel() }, 10000)
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) { await reader.cancel(); throw new ApiError(413, 'Demande trop volumineuse.') }
      chunks.push(value)
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) }
    catch { throw new ApiError(400, 'La demande est illisible. Réessayez.') }
  } finally { clearTimeout(timer); reader.releaseLock() }
}
export function requestIp(request: NextRequest) {
  // Vercel overwrites its dedicated header. Other reverse proxies must sanitize forwarded headers.
  const forwarded = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for') : request.headers.get('x-forwarded-for')
  const candidate = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || ''
  return isIP(candidate) ? candidate : 'unknown'
}
