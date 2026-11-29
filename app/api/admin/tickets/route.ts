import type { NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/server/supabase'
import { hasPermission, requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'
import { ManualTicketSchema, ticketFields } from '@/lib/adminTickets'
import { parseTicketListQuery } from '@/lib/ticketList'

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission(request, 'read:tickets')
    const input = parseTicketListQuery(request.nextUrl.searchParams)
    const canDelete = hasPermission(user.role, 'delete:tickets')
    if (input.view === 'trash' && !canDelete) throw new ApiError(403, 'La corbeille est réservée aux administrateurs.')
    const { data, error } = await createServiceClient().rpc('admin_list_tickets', {
      p_query: input.q, p_status: input.status, p_service: input.service, p_follow_up: input.followUp === '1',
      p_sort: input.sort, p_view: input.view, p_page: input.page, p_limit: input.limit,
    })
    if (error) throw error
    if (!data || !Array.isArray(data.tickets)) throw new Error('Invalid ticket listing response')
    return json({ success: true, ...data, stats: { ...data.stats, trash: canDelete ? data.stats.trash : 0 } })
  } catch (error) { return apiError(error) }
}

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const user = await requirePermission(request, 'create:tickets')
    if (!hasPermission(user.role, 'view:admin')) throw new ApiError(403, 'Permission refusée.')
    const { idempotency_key, ...fields } = ManualTicketSchema.parse(await readJson(request))
    const database = createServiceClient()
    const { data, error } = await database.from('tickets')
      .insert({ ...fields, idempotency_key, status: 'nouveau' }).select(ticketFields).single()
    if (error?.code === '23505') {
      const { data: existing, error: lookupError } = await database.from('tickets')
        .select(ticketFields).eq('idempotency_key', idempotency_key).maybeSingle()
      if (lookupError) throw lookupError
      if (!existing || Object.entries(fields).some(([field, value]) => existing[field as keyof typeof existing] !== value)) {
        throw new ApiError(409, 'Cette demande a déjà été utilisée. Ouvrez un nouveau formulaire pour créer une autre demande.')
      }
      return json({ success: true, ticketId: existing.id, ticket: existing })
    }
    if (error || !data) throw error || new Error('Missing ticket')
    return json({ success: true, ticketId: data.id, ticket: data }, 201)
  } catch (error) { return apiError(error) }
}
