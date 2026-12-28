import { z } from 'zod'

export const methods = ['especes', 'carte', 'virement', 'cheque'] as const
export const methodLabels: Record<(typeof methods)[number], string> = { especes: 'Espèces', carte: 'Carte', virement: 'Virement', cheque: 'Chèque' }
export interface Task { t: string; done: boolean }
export interface Client { id: string; ref: string | null; name: string; phone: string; email: string; address: string; city: string; ask: string
  plan_total_minutes: number | null; plan_left_minutes: number | null; updated_at: string; due_cents: number }
export interface Visit { id: string; client_id: string; day: string; time: string; subject: string; tasks: Task[]; bring: string; price_cents: number
  status: 'prevue' | 'terminee' | 'annulee'; minutes: number | null; on_plan: boolean; note: string; paid_cents: number; updated_at: string }
export interface Payment { id: string; visit_id: string | null; amount_cents: number; method: (typeof methods)[number]; day: string }
export interface Day { visits: (Visit & { client: Client })[]; received_cents: number; due_cents: number }
export interface ClientFile { client: Client; visits: Visit[]; payments: Payment[] }
type Method = (typeof methods)[number]
export interface Upcoming { visits: (Visit & { client: Client })[]; owed: { id: string; name: string; city: string; owed_cents: number }[] }
export interface Month { received_cents: number; methods: Partial<Record<Method, number>>; payments: { id: string; client_id: string; client_name: string; amount_cents: number; method: Method; day: string }[] }
/** Lignes brutes de la base, sans calcul. */
export interface Backup { exported_at: string; clients: Omit<Client, 'due_cents'>[]
  visits: (Omit<Visit, 'day' | 'time' | 'paid_cents'> & { start_at: string })[]
  payments: { id: string; client_id: string; visit_id: string | null; amount_cents: number; method: Method; received_at: string; cancelled_at: string | null }[]; reopenings: unknown[] }

const version = z.string().datetime({ offset: true })
const cents = z.number().int().min(0).max(10000000)
export const MonthSchema = z.string().regex(/^20\d\d-(?:0[1-9]|1[0-2])$/, 'Mois invalide.')
export const DaySchema = z.string().date('Date invalide.')
const text = (max: number) => z.string().trim().max(max, `${max} caractères maximum.`)
const phone = text(30).transform(value => value.replace(/[\s.()-]/g, ''))
  .refine(value => !value || /^(?:0[1-9]\d{8}|\+\d{8,15})$/.test(value), 'Numéro de téléphone invalide.')
const email = text(254).refine(value => !value || z.string().email().safeParse(value).success, 'Adresse e-mail invalide.')
const minutes = z.number().int().max(6000).nullable()
const clientFields = z.object({
  ref: z.string().trim().regex(/^CLI-\d{3,6}$/, 'Écrivez par exemple CLI-017.').nullable(),
  name: text(120).min(1, 'Indiquez le nom.'), phone, email, address: text(200), city: text(100), ask: text(500),
  plan_total_minutes: minutes, plan_left_minutes: minutes,
}).strict().refine(value => (value.plan_total_minutes === null) === (value.plan_left_minutes === null)
  && (value.plan_total_minutes === null || (value.plan_total_minutes >= 1 && value.plan_left_minutes! >= 0 && value.plan_left_minutes! <= value.plan_total_minutes)),
{ path: ['plan_left_minutes'], message: 'Le temps restant ne peut pas dépasser le forfait.' })
export const ClientSaveSchema = z.object({ changes: clientFields, expected: version.optional() }).strict()

const tasks = z.array(z.object({ t: text(200).min(1), done: z.boolean() }).strict()).max(20, '20 tâches maximum.')
export const VisitSaveSchema = z.object({
  day: DaySchema, time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Heure invalide.'), expected: version.optional(),
  changes: z.object({ subject: text(200).min(1, 'Indiquez l’objet de la visite.'), tasks, bring: text(500), price_cents: cents,
    status: z.enum(['prevue', 'annulee']).optional() }).strict(),
}).strict()
const payment = z.object({ amount_cents: cents.min(1, 'Montant invalide.'), method: z.enum(methods) }).strict()
export const PaymentSchema = payment.extend({ key: z.string().uuid() }).strict()
export const CompleteSchema = z.object({ expected: version, key: z.string().uuid(), minutes: z.number().int().min(1).max(1440), tasks, note: text(2000),
  on_plan: z.boolean(), price_cents: cents, payment: payment.nullable() }).strict()
  .refine(value => !value.on_plan || (!value.payment && value.price_cents === 0), 'Une visite prise sur le forfait n’est pas facturée en plus.')
export const ReopenSchema = z.object({ expected: version }).strict()
