/**
 * Environment Variable Validation
 * Validates all required environment variables on startup
 * Prevents cryptic runtime errors from missing config
 */

interface EnvValidationResult {
  valid: boolean
  missing: string[]
  warnings: string[]
}

const REQUIRED_ENV_VARS = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_RECAPTCHA_SITE_KEY',
  'RECAPTCHA_SECRET_KEY'
]

const OPTIONAL_ENV_VARS = [
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'NEXT_PUBLIC_APP_URL'
]

/**
 * Validate environment variables
 * Call this on app startup to catch missing config early
 */
export function validateEnvironment(): EnvValidationResult {
  const missing: string[] = []
  const warnings: string[] = []

  // Check required variables
  for (const envVar of REQUIRED_ENV_VARS) {
    if (!process.env[envVar]) {
      missing.push(envVar)
    }
  }

  // Check optional variables
  for (const envVar of OPTIONAL_ENV_VARS) {
    if (!process.env[envVar]) {
      warnings.push(`Optional env var missing: ${envVar}`)
    }
  }

  // Additional validation
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
    } catch {
      missing.push('NEXT_PUBLIC_SUPABASE_URL (invalid URL format)')
    }
  }

  // Check Redis if configured
  if (process.env.UPSTASH_REDIS_REST_URL) {
    if (!process.env.UPSTASH_REDIS_REST_TOKEN) {
      missing.push('UPSTASH_REDIS_REST_TOKEN (required when URL is set)')
    }
    try {
      new URL(process.env.UPSTASH_REDIS_REST_URL)
    } catch {
      missing.push('UPSTASH_REDIS_REST_URL (invalid URL format)')
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings
  }
}

/**
 * Log environment validation result
 */
export function logValidationResult(result: EnvValidationResult): void {
  if (result.valid) {
    console.warn('✅ Environment variables validated successfully')
    if (result.warnings.length > 0) {
      console.warn('⚠️  Warnings:')
      result.warnings.forEach(w => console.warn(`   - ${w}`))
    }
  } else {
    console.error('❌ Environment validation failed:')
    result.missing.forEach(m => console.error(`   - ${m}`))
    if (result.warnings.length > 0) {
      console.warn('⚠️  Warnings:')
      result.warnings.forEach(w => console.warn(`   - ${w}`))
    }
  }
}

/**
 * Validate and throw if critical vars missing
 */
export function assertEnvironmentValid(): void {
  const result = validateEnvironment()
  if (!result.valid) {
    logValidationResult(result)
    throw new Error(
      `Missing required environment variables: ${result.missing.join(', ')}`
    )
  }
}
