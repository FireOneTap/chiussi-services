import type { NextRequest } from 'next/server'
import { MonthSchema } from '@/lib/app/schemas'
import { call, handle } from '@/lib/server/app'

export const GET = (request: NextRequest) => handle(request, () => call('app_month', { p_month: MonthSchema.parse(request.nextUrl.searchParams.get('month')) + '-01' }))
