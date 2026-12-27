import type { NextRequest } from 'next/server'
import { PaymentSchema } from '@/lib/app/schemas'
import { call, handle, readId, type IdContext } from '@/lib/server/app'

export const POST = (request: NextRequest, context: IdContext) => handle(request, async body => {
  const value = PaymentSchema.parse(body)
  return call('app_payment_add', { p_key: value.key, p_client: await readId(context), p_visit: null, p_amount: value.amount_cents, p_method: value.method })
}, 201)
