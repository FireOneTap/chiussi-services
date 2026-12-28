import type { NextRequest } from 'next/server'
import { call, handle } from '@/lib/server/app'

export const GET = (request: NextRequest) => handle(request, () => call('app_upcoming'))
