import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { hasPermission, requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json } from '@/lib/server/http'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermission(request, 'read:tickets')
    const id = z.string().uuid().parse((await params).id)
    const database = createServiceClient()
    const { data: ticket, error: ticketError } = await database.from('tickets').select('id,deleted_at').eq('id', id).maybeSingle()
    if (ticketError) throw ticketError
    if (!ticket || (ticket.deleted_at && !hasPermission(user.role, 'delete:tickets'))) throw new ApiError(404, 'Demande introuvable.')
    const { data, error } = await database.from('ticket_history').select('id,action,created_at')
      .eq('ticket_id', id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(101)
    if (error) throw error
    return json({ events: (data || []).slice(0, 100), hasMore: (data?.length || 0) > 100 })
  } catch (error) { return apiError(error) }
}
