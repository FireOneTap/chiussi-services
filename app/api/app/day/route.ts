import type { NextRequest } from 'next/server'
import { DaySchema } from '@/lib/app/schemas'
import { call, handle } from '@/lib/server/app'

export const GET = (request: NextRequest) => handle(request, () => call('app_day', { p_day: DaySchema.parse(request.nextUrl.searchParams.get('day')) }))
