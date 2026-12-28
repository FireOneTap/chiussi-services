export const euros = (cents: number) => (cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' €'
export const duration = (value: number) => value < 60 ? `${value} min` : `${Math.floor(value / 60)} h${value % 60 ? ' ' + String(value % 60).padStart(2, '0') : ''}`
export const hour = (time: string) => time.replace(':', ' h ')
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
export function shiftDay(day: string, count: number) {
  const date = new Date(day + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}
export function dayLabel(day: string, short = false) {
  const text = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...(short ? { day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' }) } as Intl.DateTimeFormatOptions).format(new Date(day + 'T12:00:00Z'))
  return text.charAt(0).toUpperCase() + text.slice(1)
}
export function shiftMonth(month: string, count: number) {
  const date = new Date(month + '-15T12:00:00Z'); date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}
export function monthLabel(month: string) {
  const text = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(month + '-15T12:00:00Z'))
  return text.charAt(0).toUpperCase() + text.slice(1)
}
/** « 40,50 » → 4050. Renvoie null si le montant n’est pas lisible, jamais une valeur devinée. */
export function parseEuros(value: string) {
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(value.replace(/[\s€]/g, ''))
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null
}
export const phoneLabel = (value: string) => /^0\d{9}$/.test(value) ? value.replace(/(\d\d)(?=\d)/g, '$1 ') : value
