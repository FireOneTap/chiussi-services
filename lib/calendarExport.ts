export interface CalendarAppointment {
  id: string; title: string; start_time: string; end_time: string
  city?: string; description?: string; phone?: string; email?: string
}
function calendarText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')
}
function calendarDate(value: string | Date) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) throw new Error('Date de rendez-vous invalide.')
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}
// Calendar lines are limited to 75 UTF-8 bytes without splitting Unicode characters.
function foldLine(line: string) {
  const encoder = new TextEncoder()
  let result = ''
  let bytes = 0
  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > 75) { result += '\r\n '; bytes = 1 }
    result += character
    bytes += size
  }
  return result
}
export function createAppointmentCalendar(appointment: CalendarAppointment, now = new Date()) {
  const description = [appointment.description, appointment.phone && `Téléphone : ${appointment.phone}`,
    appointment.email && `E-mail : ${appointment.email}`].filter(Boolean).join('\n')
  const identifier = appointment.id.replace(/[^a-zA-Z0-9-]/g, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chiussi Services Numeriques//Planning//FR', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:${identifier}@chiussi-services.vercel.app`, `DTSTAMP:${calendarDate(now)}`,
    `DTSTART:${calendarDate(appointment.start_time)}`, `DTEND:${calendarDate(appointment.end_time)}`,
    `SUMMARY:${calendarText(appointment.title)}`, `LOCATION:${calendarText(appointment.city || '')}`,
    `DESCRIPTION:${calendarText(description)}`, 'END:VEVENT', 'END:VCALENDAR', '',
  ].map(foldLine).join('\r\n')
}
export function downloadAppointmentCalendar(appointment: CalendarAppointment) {
  const url = URL.createObjectURL(new Blob([createAppointmentCalendar(appointment)], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `rendez-vous-${appointment.id.replace(/[^a-zA-Z0-9-]/g, '')}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
