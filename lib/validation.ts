/**
 * Validation des données de formulaire de tickets
 */

export interface FormDataErrors {
  full_name?: string
  email?: string
  phone?: string
  city?: string
  description?: string
}

export function validateTicketForm(formData: {
  full_name: string
  email: string
  phone: string
  city: string
  description: string
}): FormDataErrors {
  const errors: FormDataErrors = {}

  // Validation full_name
  if (!formData.full_name?.trim()) {
    errors.full_name = 'Le nom est requis'
  } else if (formData.full_name.trim().length < 2) {
    errors.full_name = 'Le nom doit contenir au minimum 2 caractères'
  } else if (formData.full_name.length > 100) {
    errors.full_name = 'Le nom doit contenir au maximum 100 caractères'
  }

  // Validation email - RFC 5322 compatible format
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
  if (!formData.email?.trim()) {
    errors.email = "L'email est requis"
  } else if (!emailRegex.test(formData.email)) {
    errors.email = "L'email doit être au format: exemple@domaine.com"
  }

  // Validation phone - France
  // Accepts formats: +33123456789, 0123456789, +33 1 23 45 67 89, 01 23 45 67 89
  const phoneRegex = /^(\+33|0)[1-9](?:[0-9]{7,8})$/
  if (!formData.phone?.trim()) {
    errors.phone = 'Le téléphone est requis'
  } else {
    // Remove spaces, dots, hyphens for validation
    const cleanPhone = formData.phone.replace(/[\s.-]/g, '')
    if (!phoneRegex.test(cleanPhone)) {
      errors.phone = 'Le téléphone doit être un numéro français valide (ex: 06 62 04 38 91 ou +33 1 23 45 67 89)'
    }
    // Also validate length (French numbers are 10 digits or 12 with +33)
    if (cleanPhone.length < 10 || cleanPhone.length > 13) {
      errors.phone = 'Le numéro de téléphone doit avoir entre 10 et 13 caractères'
    }
  }

  // Validation city
  if (!formData.city?.trim()) {
    errors.city = 'La ville est requise'
  } else if (formData.city.trim().length < 2) {
    errors.city = 'La ville doit contenir au minimum 2 caractères'
  }

  // Validation description
  if (!formData.description?.trim()) {
    errors.description = 'La description est requise'
  } else if (formData.description.trim().length < 10) {
    errors.description = 'La description doit contenir au minimum 10 caractères'
  } else if (formData.description.length > 2000) {
    errors.description = 'La description ne doit pas dépasser 2000 caractères'
  }

  return errors
}

/**
 * Sanitize input pour prévenir XSS
 * ⚠️ IMPORTANT: Toujours exécuter APRÈS validation côté serveur
 */

export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') {
    return ''
  }
  
  // 1. Limiter la taille EN PREMIER
  const limited = input.slice(0, 500).trim()
  
  // 2. Échapper les caractères HTML dangereux
  return limited
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

/**
 * Format téléphone pour l'affichage
 */
export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '')
  if (cleaned.length !== 10) return phone
  return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8)}`
}
