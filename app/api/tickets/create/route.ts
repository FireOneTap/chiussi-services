import { randomUUID } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { createServiceClient } from '@/lib/server/supabase'
import { ApiError, apiError, json, readJson, requireSameOrigin, requestIp } from '@/lib/server/http'
import { checkTicketRateLimit } from '@/lib/rateLimit'
import { scheduleTicketAlert } from '@/lib/server/ticketAlert'

const TicketSchema = z.object({
  service_type: z.enum(['Particulier', 'Professionnel', 'Administratif']),
  full_name: z.string().trim().min(2, 'Indiquez votre nom.').max(100),
  email: z.string().trim().email('Indiquez un email valide.').max(254),
  phone: z.string().trim().max(30).transform(value => value.replace(/[\s.()-]/g, ''))
    .refine(value => /^(?:0[1-9]\d{8}|\+33[1-9]\d{8})$/.test(value), 'Indiquez un numéro français valide.'),
  city: z.string().trim().min(2, 'Indiquez votre commune.').max(100),
  description: z.string().trim().min(10, 'Décrivez votre besoin en quelques mots.').max(2000, '2000 caractères maximum.'),
  website: z.string().max(500).optional(),
  idempotency_key: z.string().uuid().optional(),
})

export async function POST(request: NextRequest) {
  try {
    requireSameOrigin(request)
    const rate = await checkTicketRateLimit(requestIp(request))
    if (!rate.success) return json({ error: 'Trop de demandes. Réessayez plus tard ou appelez-nous.' }, 429,
      { 'Retry-After': String(Math.max(1, Math.ceil((rate.resetTime - Date.now()) / 1000))) })
    const body = TicketSchema.parse(await readJson(request))
    if (body.website?.trim()) throw new ApiError(400, 'La demande n’a pas pu être envoyée. Appelez-nous si le problème persiste.')
    const { website: _website, idempotency_key, ...fields } = body
    const key = idempotency_key || randomUUID()
    const database = createServiceClient()
    const { data, error } = await database.from('tickets')
      .insert({ ...fields, status: 'nouveau', idempotency_key: key }).select('id').single()
    if (error?.code === '23505' && idempotency_key) {
      // The unique database index handles simultaneous submissions, including multiple server instances.
      const { data: existing, error: lookupError } = await database.from('tickets')
        .select('id,full_name,email,phone,city,description,service_type').eq('idempotency_key', key).maybeSingle()
      if (lookupError) throw lookupError
      if (!existing || Object.entries(fields).some(([field, value]) => existing[field as keyof typeof existing] !== value)) {
        throw new ApiError(409, 'Cette demande a déjà été utilisée. Actualisez le formulaire pour une nouvelle demande.')
      }
      return json({ success: true, ticketId: existing.id })
    }
    if (error || !data) throw error || new Error('Missing ticket')
    // Sent after the response; can never turn a saved request into an error.
    scheduleTicketAlert(String(data.id))
    return json({ success: true, ticketId: data.id }, 201)
  } catch (error) { return apiError(error) }
}
