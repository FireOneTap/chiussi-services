import { z } from 'zod'
import { ticketStatuses } from '@/lib/adminTickets'

const QuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  status: z.enum(['all', 'active', ...ticketStatuses]).default('all'),
  service: z.enum(['all', 'Particulier', 'Professionnel', 'Administratif']).default('all'),
  followUp: z.enum(['0', '1']).default('0'),
  sort: z.enum(['recent', 'oldest', 'follow-up']).default('recent'),
  view: z.enum(['active', 'trash']).default('active'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(25),
}).strict()

export function parseTicketListQuery(params: URLSearchParams) {
  const input = QuerySchema.parse(Object.fromEntries(params))
  return { ...input, q: input.q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR').replace(/œ/g, 'oe').replace(/æ/g, 'ae') }
}
