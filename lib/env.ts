/**
 * Validation stricte des variables d'environnement
 * Utilise Zod pour valider et typer toutes les env vars requises
 */

import { z } from 'zod'

const envSchema = z.object({
  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
  
  // reCAPTCHA v3 (OPTIONAL)
  NEXT_PUBLIC_RECAPTCHA_SITE_KEY: z.string().optional(),
  RECAPTCHA_SECRET_KEY: z.string().optional(),
  
  // App URL
  NEXT_PUBLIC_APP_URL: z.string().url('NEXT_PUBLIC_APP_URL must be a valid URL'),
  
  // reCAPTCHA threshold (optional)
  RECAPTCHA_SCORE_THRESHOLD: z.string().transform(Number).pipe(z.number().min(0).max(1)).optional().default('0.5'),
})

export type Env = z.infer<typeof envSchema>

/**
 * Valide et exporte les variables d'environnement
 * Lance une erreur au démarrage si une variable est manquante
 */
export function validateEnv(): Env {
  const env = process.env
  
  try {
    return envSchema.parse(env)
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors
        .map(e => `${e.path.join('.')} - ${e.message}`)
        .join('\n')
      
      throw new Error(
        `❌ Validation des variables d'environnement échouée:\n${missingVars}\n\nVérifiez .env.local et Vercel Environment Variables`
      )
    }
    throw error
  }
}

// Export les variables validées
export const env = validateEnv()
