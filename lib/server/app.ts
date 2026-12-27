import 'server-only'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { requirePermission } from '@/lib/rbac'
import { createServiceClient } from '@/lib/server/supabase'
import { ApiError, apiError, json, readJson, requireSameOrigin } from '@/lib/server/http'

const messages: Record<string, [number, string]> = {
  P0002: [404, 'Fiche introuvable.'],
  P0001: [409, 'Cette visite est déjà terminée ou annulée.'],
  PT409: [409, 'Cette fiche a changé entre-temps. Rouvrez-la, puis recommencez.'],
  PT422: [400, 'Le montant dépasse ce que le client doit. Vérifiez le prix de la visite.'],
  PT423: [400, 'Il ne reste pas assez de temps sur ce forfait.'],
  '23505': [409, 'Ce numéro de client est déjà utilisé.'],
  '22023': [400, 'Vérifiez les informations saisies.'], '23514': [400, 'Vérifiez les informations saisies.'], '23502': [400, 'Vérifiez les informations saisies.'],
}
export type IdContext = { params: Promise<{ id: string }> }
export const readId = async (context: IdContext) => z.string().uuid().parse((await context.params).id)
export async function call(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await createServiceClient().rpc(name, args)
  if (error) { const known = messages[error.code]; throw known ? new ApiError(...known) : error }
  if (data === null || data === undefined) throw new Error('Missing result')
  return data
}
/** Réservé à l’administrateur. Toute écriture doit venir du site lui-même. */
export async function handle(request: NextRequest, work: (body: unknown) => Promise<unknown>, status = 200) {
  try {
    const writes = request.method !== 'GET'
    if (writes) requireSameOrigin(request)
    await requirePermission(request, 'manage:clients')
    return json(await work(writes ? await readJson(request, 32768) : null), status)
  } catch (error) { return apiError(error) }
}
