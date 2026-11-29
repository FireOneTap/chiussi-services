import { describe, expect, it } from 'vitest'
import { createAppointmentCalendar } from '@/lib/calendarExport'

describe('calendar export', () => {
  const appointment = {
    id: '123e4567-e89b-42d3-a456-426614174000', title: 'Intervention à La Garde-Freinet',
    start_time: '2026-10-06T10:30:00+02:00', end_time: '2026-10-06T12:00:00+02:00',
    city: 'La Garde-Freinet', description: 'Installation du réseau',
  }
  it('converts appointment times to UTC for a correct calendar import', () => {
    const content = createAppointmentCalendar(appointment, new Date('2026-10-05T09:00:00Z'))
    expect(content).toContain('DTSTART:20261006T083000Z\r\n')
    expect(content).toContain('DTEND:20261006T100000Z\r\n')
    expect(content).toContain('DTSTAMP:20261005T090000Z\r\n')
    expect(content).toMatch(/END:VCALENDAR\r\n$/)
    expect(content).not.toContain('ATTENDEE:')
  })
  it('escapes customer-entered text so it cannot create calendar properties', () => {
    const content = createAppointmentCalendar({ ...appointment, title: 'Client, A; B\\C', description: 'Problème\r\nATTENDEE:mailto:test@example.com' })
    expect(content).toContain('SUMMARY:Client\\, A\\; B\\\\C\r\n')
    expect(content).toContain('DESCRIPTION:Problème\\nATTENDEE:mailto:test@example.com')
    expect(content.split('\r\n').some(line => line.startsWith('ATTENDEE:'))).toBe(false)
  })
  it('folds long Unicode text into valid lines while preserving every character', () => {
    const description = 'Réparation à domicile 🔧 '.repeat(12)
    const content = createAppointmentCalendar({ ...appointment, description })
    for (const line of content.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    const unfolded = content.replace(/\r\n /g, '')
    expect(unfolded).toContain(`DESCRIPTION:${description}`)
  })
})
