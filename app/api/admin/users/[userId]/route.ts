import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { requirePermission } from '@/lib/rbac'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'
export async function PUT(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    requireSameOrigin(request)
    const actor = await requirePermission(request, 'manage:users')
    const userId = z.string().uuid().parse((await params).userId)
    const { role } = z.object({ role: z.enum(['admin', 'moderator', 'user']) }).strict().parse(await readJson(request, 1024))
    if (actor.id === userId && role !== 'admin') throw new ApiError(400, 'Vous ne pouvez pas retirer votre propre accès administrateur.')
    const database = createServiceClient()
    const { data: target, error: userError } = await database.auth.admin.getUserById(userId)
    if (userError || !target.user) throw new ApiError(404, 'Utilisateur introuvable.')
    const { error } = await database.from('profiles').upsert({ id: userId, role }, { onConflict: 'id' })
    if (error) throw error
    return json({ success: true, userId, role })
  } catch (error) { return apiError(error) }
}
