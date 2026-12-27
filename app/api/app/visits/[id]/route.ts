import type { NextRequest } from 'next/server'
import { VisitSaveSchema } from '@/lib/app/schemas'
import { call, handle, readId, type IdContext } from '@/lib/server/app'

export const PATCH = (request: NextRequest, context: IdContext) => handle(request, async body => {
  const value = VisitSaveSchema.parse(body)
  return call('app_visit_save', { p_id: await readId(context), p_client: null, p_start_local: value.day + 'T' + value.time, p_changes: value.changes, p_expected: value.expected ?? null })
})
