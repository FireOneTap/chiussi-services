import { z } from 'zod'

export const ticketStatuses = ['nouveau', 'contacté', 'planifié', 'en cours', 'terminé', 'annulé'] as const
export const ticketFields = 'id,full_name,email,phone,city,description,service_type,status,created_at,internal_notes,follow_up_at,updated_at,deleted_at'

const EmailSchema = z.string().trim().max(254).refine(value => !value || z.string().email().safeParse(value).success,
  'Indiquez un email valide.').default('')
const PhoneSchema = z.string().trim().max(30).transform(value => value.replace(/[\s.()-]/g, ''))
  .refine(value => !value || /^(?:0[1-9]\d{8}|\+33[1-9]\d{8})$/.test(value), 'Indiquez un numéro français valide.').default('')

export const ManualTicketSchema = z.object({
  full_name: z.string().trim().min(2, 'Indiquez le nom du client.').max(100),
  city: z.string().trim().min(2, 'Indiquez la commune.').max(100),
  description: z.string().trim().min(10, 'Décrivez le besoin en quelques mots.').max(2000),
  service_type: z.enum(['Particulier', 'Professionnel', 'Administratif']),
  email: EmailSchema,
  phone: PhoneSchema,
  idempotency_key: z.string().uuid(),
}).strict().refine(value => !!value.email || !!value.phone, {
  path: ['phone'], message: 'Indiquez au moins un téléphone ou un email pour joindre le client.',
})

export const UpdateTicketSchema = z.object({
  full_name: z.string().trim().min(2, 'Indiquez le nom du client.').max(100).optional(),
  city: z.string().trim().min(2, 'Indiquez la commune.').max(100).optional(),
  description: z.string().trim().min(1, 'Indiquez le besoin du client.').max(2000).optional(),
  service_type: z.enum(['Particulier', 'Professionnel', 'Administratif']).optional(),
  email: EmailSchema.optional(),
  phone: PhoneSchema.optional(),
  status: z.enum(ticketStatuses).optional(),
  internal_notes: z.string().trim().max(5000, '5000 caractères maximum.').optional(),
  follow_up_at: z.string().datetime({ offset: true }).nullable().optional(),
  expected_updated_at: z.string().datetime({ offset: true }).optional(),
}).strict().refine(value => Object.keys(value).some(key => key !== 'expected_updated_at'),
  'Aucune modification à enregistrer.').refine(value => value.email !== '' || value.phone !== '', {
    path: ['phone'], message: 'Conservez au moins un téléphone ou un email pour joindre le client.',
  })

export const TicketActionSchema = z.object({
  action: z.enum(['trash', 'restore']),
  expected_updated_at: z.string().datetime({ offset: true }),
}).strict()

export const DeleteTicketSchema = z.object({
  confirmation: z.literal('SUPPRIMER'),
  expected_updated_at: z.string().datetime({ offset: true }),
}).strict()

export function visibleTicket(ticket: Record<string, unknown>) {
  return Object.fromEntries(ticketFields.split(',').map(field => [field, ticket[field]]))
}
