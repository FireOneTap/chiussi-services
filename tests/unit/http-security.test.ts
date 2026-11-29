// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
vi.mock('server-only', () => ({}))
import { readJson, requireSameOrigin } from '@/lib/server/http'

function request(headers: Record<string, string> = {}, body = '{}') {
  return new NextRequest('https://example.com/api/tickets/create', {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body,
  })
}
describe('HTTP request boundary', () => {
  it.each<Record<string, string>>([
    {}, { origin: 'null' }, { origin: 'https://example.com.attacker.invalid' },
    { origin: 'http://example.com' }, { origin: 'https://example.com:444' },
    { origin: 'https://example.com', 'sec-fetch-site': 'cross-site' },
    { origin: 'https://example.com', 'sec-fetch-site': 'same-site' },
  ])('rejects missing, opaque, foreign or cross-site origin signals: %j', headers => {
    expect(() => requireSameOrigin(request(headers))).toThrowError('Origine de la demande refusée.')
  })
  it('accepts the exact origin on a browser same-origin request', () => {
    expect(() => requireSameOrigin(request({ origin: 'https://example.com', 'sec-fetch-site': 'same-origin' }))).not.toThrow()
  })
  it('refuses non-JSON request bodies', async () => {
    await expect(readJson(request({ 'content-type': 'text/plain' }))).rejects.toMatchObject({ status: 415 })
  })
  it('refuses an oversized declared body before reading it', async () => {
    await expect(readJson(request({ 'content-length': '20000' }))).rejects.toMatchObject({ status: 413 })
  })
  it('counts UTF-8 bytes rather than UTF-16 code units for untrusted body limits', async () => {
    const body = JSON.stringify({ value: 'é'.repeat(600) })
    expect(body.length).toBeLessThan(1000)
    await expect(readJson(request({}, body), 1000)).rejects.toMatchObject({ status: 413 })
  })
  it('returns a controlled error for malformed JSON', async () => {
    await expect(readJson(request({}, '{broken json'))).rejects.toMatchObject({ status: 400 })
  })
  it('parses an allowed request without altering customer text', async () => {
    const body = { description: 'L’écran affiche <error> & ne démarre pas.' }
    expect(await readJson(request({}, JSON.stringify(body)))).toEqual(body)
  })
})
