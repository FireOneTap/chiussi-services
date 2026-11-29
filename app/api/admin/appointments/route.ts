import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'

export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, 'manage:appointments')
    const start = z.string().datetime({ offset: true }).parse(request.nextUrl.searchParams.get('start'))
    const end = z.string().datetime({ offset: true }).parse(request.nextUrl.searchParams.get('end'))
    if (Date.parse(end) <= Date.parse(start) || Date.parse(end) - Date.parse(start) > 366 * 86400000) {
      throw new ApiError(400, 'Période de calendrier invalide.')
    }
    const { data, error } = await createServiceClient().rpc('admin_list_appointments', { p_start: start, p_end: end })
    if (error) throw error
    return json(data || { appointments: [], count: 0, truncated: false })
  } catch (error) { return apiError(error) }
}

const CreateSchema = z.object({ ticket_id: z.string().uuid(),
  start_time: z.string().datetime({ offset: true }), end_time: z.string().datetime({ offset: true }),
}).strict().refine(value => Date.parse(value.end_time) > Date.parse(value.start_time) &&
  Date.parse(value.end_time) - Date.parse(value.start_time) <= 86400000, 'Durée du rendez-vous invalide.')

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    await requirePermission(request, 'manage:appointments')
    const body = CreateSchema.parse(await readJson(request, 2048))
    const { data, error } = await createServiceClient().rpc('admin_schedule_ticket', {
      p_ticket_id: body.ticket_id, p_start: body.start_time, p_end: body.end_time,
    })
    if (error) {
      if (error.code === 'P0002') throw new ApiError(404, 'Demande introuvable.')
      if (error.code === 'P0001') throw new ApiError(409, 'Cette demande est clôturée ou dans la corbeille. Restaurez-la et rouvrez-la avant de planifier une intervention.')
      throw error
    }
    if (!data?.id) throw new Error('Missing appointment')
    return json({ success: true, appointmentId: data.id }, 201)
  } catch (error) { return apiError(error) }
}
