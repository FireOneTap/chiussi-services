import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'

type Context = { params: Promise<{ id: string }> }
const UpdateSchema = z.union([
  z.object({ status: z.enum(['prevu', 'termine']) }).strict(),
  z.object({ description: z.string().trim().min(1).max(2000) }).strict(),
  z.object({ start_time: z.string().datetime({ offset: true }), end_time: z.string().datetime({ offset: true }) }).strict()
    .refine(value => Date.parse(value.end_time) > Date.parse(value.start_time) &&
      Date.parse(value.end_time) - Date.parse(value.start_time) <= 86400000, 'Durée du rendez-vous invalide.'),
])
export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    requireSameOrigin(request)
    await requirePermission(request, 'manage:appointments')
    const id = z.string().uuid().parse((await params).id)
    const changes = UpdateSchema.parse(await readJson(request, 10000))
    const { error } = await createServiceClient().rpc('admin_update_appointment', {
      p_id: id,
      ...('status' in changes ? { p_status: changes.status } : {}),
      ...('description' in changes ? { p_description: changes.description } : {}),
      ...('start_time' in changes ? { p_start: changes.start_time, p_end: changes.end_time } : {}),
    })
    if (error) {
      if (error.code === 'P0002') throw new ApiError(404, 'Rendez-vous introuvable.')
      if (error.code === 'P0001') throw new ApiError(409, 'Restaurez la demande depuis la corbeille avant de modifier ses rendez-vous.')
      throw error
    }
    return json({ success: true })
  } catch (error) { return apiError(error) }
}
export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    requireSameOrigin(request)
    await requirePermission(request, 'manage:appointments')
    const id = z.string().uuid().parse((await params).id)
    const { error } = await createServiceClient().rpc('admin_delete_appointment', { p_id: id })
    if (error) {
      if (error.code === 'P0002') throw new ApiError(404, 'Rendez-vous introuvable.')
      if (error.code === 'P0001') throw new ApiError(409, 'Restaurez la demande depuis la corbeille avant de modifier ses rendez-vous.')
      throw error
    }
    return json({ success: true })
  } catch (error) { return apiError(error) }
}
