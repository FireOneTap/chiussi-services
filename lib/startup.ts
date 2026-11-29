/**
 * Application Startup Validation
 * Call this in server.js or next.config.js to validate environment on startup
 */

import { validateEnvironment, logValidationResult } from './envValidation'

/**
 * Validate environment and exit if critical variables are missing
 * Should be called before starting the application server
 */
export function validateStartup(): void {
  if (process.env.NODE_ENV === 'production') {
    const validation = validateEnvironment()
    logValidationResult(validation)
    
    if (!validation.valid) {
      console.error('❌ CRITICAL: Environment validation failed - cannot start application')
      console.error('Missing required environment variables:')
      validation.missing.forEach(m => console.error(`  - ${m}`))
      process.exit(1)
    }
  }
}

// Call validation on module load (server-side only)
if (typeof window === 'undefined') {
  validateStartup()
}
