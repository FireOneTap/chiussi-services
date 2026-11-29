// Compatibility adapter: submissions always use the validated endpoint on this origin.
export async function submitTicket(formData: {
  full_name: string; email: string; phone: string; city: string;
  description: string; service_type: string; website?: string;
}, idempotencyKey = crypto.randomUUID()) {
  try {
    const response = await fetch('/api/tickets/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...formData, idempotency_key: idempotencyKey }),
    })
    const result = await response.json()
    return { success: response.ok && result.success === true, message: result.error || 'Votre demande a été envoyée.',
      errors: result.errors, data: result.ticketId ? { id: result.ticketId } : undefined }
  } catch {
    return { success: false, message: 'Connexion indisponible. Réessayez ou appelez le 06 62 04 38 91.' }
  }
}
