import type { NextRequest } from 'next/server'
import { ClientSaveSchema } from '@/lib/app/schemas'
import { call, handle, readId, type IdContext } from '@/lib/server/app'

export const GET = (request: NextRequest, context: IdContext) => handle(request, async () => call('app_client_get', { p_id: await readId(context) }))
export const PATCH = (request: NextRequest, context: IdContext) => handle(request, async body => {
  const value = ClientSaveSchema.parse(body)
  return call('app_client_save', { p_id: await readId(context), p_changes: value.changes, p_expected: value.expected ?? null })
})
