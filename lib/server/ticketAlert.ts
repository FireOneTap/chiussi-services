import 'server-only'
import { after } from 'next/server'

const DASHBOARD = 'https://chiussi-services.vercel.app/dashboard'

/**
 * Prévient Alexis qu'une demande vient d'arriver. L'e-mail ne contient volontairement
 * aucune donnée client. Ne lève jamais d'erreur : la demande est déjà enregistrée.
 */
export async function sendTicketAlert(ticketId: string): Promise<'sent' | 'disabled' | 'failed'> {
  const key = process.env.RESEND_API_KEY?.trim()
  const to = process.env.TICKET_ALERT_TO?.trim()
  if (!key || !to) return 'disabled'
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `ticket-${ticketId}`,
      },
      body: JSON.stringify({
        from: 'Chiussi Services <onboarding@resend.dev>',
        to: [to],
        subject: 'Nouvelle demande sur votre site',
        text: `Une nouvelle demande vient d’arriver sur votre site.\n\nPour la lire et rappeler la personne : ${DASHBOARD}\n\nCet e-mail ne contient aucune information client, par sécurité.`,
      }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    })
    if (response.ok) return 'sent'
    console.error(`Ticket alert refused: HTTP ${response.status}`)
  } catch (error) {
    console.error(`Ticket alert failed: ${error instanceof Error ? error.name : 'unknown'}`)
  }
  return 'failed'
}

/** Programme l'alerte après la réponse au visiteur, sans jamais faire échouer sa demande. */
export function scheduleTicketAlert(ticketId: string) {
  try { after(() => sendTicketAlert(ticketId)) }
  catch (error) { console.error(`Ticket alert not scheduled: ${error instanceof Error ? error.name : 'unknown'}`) }
}
