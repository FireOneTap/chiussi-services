export const conversionEvents = ['call_click','quote_click','email_click','form_start','form_submit_success','form_submit_error'] as const
export const conversionPages = ['/', '/tickets', '/tarifs', '/zones-intervention', '/mentions', '/services/depannage-informatique', '/services/wifi-installation', '/services/accompagnement-numerique', '/services/informatique-professionnels'] as const
export const conversionLabels: Record<string, string> = {
  call_click: 'Clics sur Appeler', quote_click: 'Clics sur Demander un devis', email_click: 'Clics sur l’adresse e-mail',
  form_start: 'Formulaires commencés', form_submit_success: 'Demandes envoyées', form_submit_error: 'Erreurs d’envoi',
}
