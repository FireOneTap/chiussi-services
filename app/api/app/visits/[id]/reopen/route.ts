import type { NextRequest } from 'next/server'
import { ReopenSchema } from '@/lib/app/schemas'
import { call, handle, readId, type IdContext } from '@/lib/server/app'

export const POST = (request: NextRequest, context: IdContext) => handle(request, async body =>
  call('app_visit_reopen', { p_id: await readId(context), p_expected: ReopenSchema.parse(body).expected }))
