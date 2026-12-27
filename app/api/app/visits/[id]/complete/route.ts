import type { NextRequest } from 'next/server'
import { CompleteSchema } from '@/lib/app/schemas'
import { call, handle, readId, type IdContext } from '@/lib/server/app'

export const POST = (request: NextRequest, context: IdContext) => handle(request, async body => {
  const value = CompleteSchema.parse(body)
  return call('app_visit_complete', { p_id: await readId(context), p_expected: value.expected, p_minutes: value.minutes, p_tasks: value.tasks, p_note: value.note,
    p_on_plan: value.on_plan, p_price: value.price_cents, p_key: value.key, p_amount: value.payment?.amount_cents ?? null, p_method: value.payment?.method ?? null })
})
