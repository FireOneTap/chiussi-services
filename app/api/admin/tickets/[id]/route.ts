import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { hasPermission, requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'
import { DeleteTicketSchema, TicketActionSchema, ticketFields, UpdateTicketSchema, visibleTicket } from '@/lib/adminTickets'

type Context = { params: Promise<{ id: string }> }

function mutationError(error: { code?: string }) {
  if (error.code === 'P0002') return new ApiError(404, 'Demande introuvable.')
  if (error.code === 'PT409' || error.code === '40001') return new ApiError(409, 'Cette demande a été modifiée ailleurs. Actualisez-la avant de réessayer pour conserver toutes les modifications.')
  if (error.code === 'P0001') return new ApiError(409, 'Action impossible dans cet état. Restaurez la demande avant de la modifier ; placez-la dans la corbeille avant de la supprimer définitivement.')
  if (error.code === '22023') return new ApiError(400, 'Vérifiez les informations et conservez au moins un téléphone ou un email.')
  return error
}

export async function GET(request: NextRequest, { params }: Context) {
  try {
    const user = await requirePermission(request, 'read:tickets')
    const id = z.string().uuid().parse((await params).id)
    const database = createServiceClient()
    const { data, error } = await database.from('tickets').select(ticketFields).eq('id', id).maybeSingle()
    if (error) throw error
    if (!data || (data.deleted_at && !hasPermission(user.role, 'delete:tickets'))) throw new ApiError(404, 'Demande introuvable.')
    const { count, error: countError } = await database.from('appointments').select('id', { count: 'exact', head: true }).eq('ticket_id', id)
    if (countError) throw countError
    return json({ ticket: { ...data, appointment_count: count || 0 } })
  } catch (error) { return apiError(error) }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    requireSameOrigin(request)
    const user = await requirePermission(request, 'update:tickets')
    const id = z.string().uuid().parse((await params).id)
    const body = z.union([TicketActionSchema, UpdateTicketSchema]).parse(await readJson(request, 32768))
    const { expected_updated_at, ...changes } = body
    const action = 'action' in body ? body.action : 'edit'
    if (action !== 'edit' && !hasPermission(user.role, 'delete:tickets')) throw new ApiError(403, 'Permission refusée.')
    const { data, error } = await createServiceClient().rpc('admin_mutate_ticket', {
      p_id: id, p_changes: action === 'edit' ? changes : {}, p_action: action,
      p_expected_updated_at: expected_updated_at || null, p_actor_id: user.id,
    })
    if (error) throw mutationError(error)
    if (!data?.id) throw new Error('Missing ticket')
    return json({ success: true, ticket: visibleTicket(data) })
  } catch (error) { return apiError(error) }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    requireSameOrigin(request)
    const user = await requirePermission(request, 'delete:tickets')
    const id = z.string().uuid().parse((await params).id)
    const body = DeleteTicketSchema.parse(await readJson(request, 2048))
    const { error } = await createServiceClient().rpc('admin_mutate_ticket', {
      p_id: id, p_changes: {}, p_action: 'delete', p_expected_updated_at: body.expected_updated_at, p_actor_id: user.id,
    })
    if (error) throw mutationError(error)
    return json({ success: true })
  } catch (error) { return apiError(error) }
}
