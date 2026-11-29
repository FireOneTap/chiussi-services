import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { conversionEvents, conversionPages } from '@/lib/conversions'
import { requirePermission } from '@/lib/rbac'
import { checkRateLimit } from '@/lib/rateLimit'
import { createServiceClient } from '@/lib/server/supabase'
import { apiError, json, readJson, requestIp, requireSameOrigin } from '@/lib/server/http'

const input = z.object({
  event: z.enum(conversionEvents), page: z.enum(conversionPages),
  placement: z.enum(['header','hero','page','bottom_cta','footer','mobile_sticky','form','service','tarifs','other']),
  consent: z.literal(true),
}).strict()

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const body = input.parse(await readJson(request, 1024))
    const limit = await checkRateLimit('conversions', requestIp(request), 60, 3600000)
    if (!limit.success) return json({ error: 'Trop de demandes.' }, 429)
    const { error } = await createServiceClient().rpc('record_conversion', { p_event: body.event, p_placement: body.placement, p_page: body.page })
    if (error) throw error
    return json({ success: true })
  } catch (error) { return apiError(error) }
}

export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, 'view:admin')
    const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10)
    const { data, error } = await createServiceClient().rpc('conversion_summary', { p_since: since })
    if (error) throw error
    return json({ counts: data || [], since })
  } catch (error) { return apiError(error) }
}
