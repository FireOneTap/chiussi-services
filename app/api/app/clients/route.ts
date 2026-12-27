import type { NextRequest } from 'next/server'
import { ClientSaveSchema } from '@/lib/app/schemas'
import { call, handle } from '@/lib/server/app'

export const GET = (request: NextRequest) => handle(request, async () => ({ clients: await call('app_clients_list') }))
export const POST = (request: NextRequest) => handle(request, body =>
  call('app_client_save', { p_id: null, p_changes: ClientSaveSchema.parse(body).changes, p_expected: null }), 201)
