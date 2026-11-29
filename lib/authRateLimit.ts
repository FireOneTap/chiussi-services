/**
 * Email-based rate limiting for login attempts
 * Prevents brute force attacks by limiting failed attempts per email
 */

interface LoginAttempt {
  count: number
  resetTime: number
}

// In-memory store for failed login attempts
const failedLoginAttempts = new Map<string, LoginAttempt>()

// Constants
const MAX_FAILED_ATTEMPTS = 5 // Lock account after 5 failed attempts
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000 // Clean expired entries every hour

let lastCleanup = Date.now()

/**
 * Check if an email is currently locked out
 */
export function isEmailLockedOut(email: string): boolean {
  const key = `login:${email.toLowerCase()}`
  const entry = failedLoginAttempts.get(key)

  if (!entry) return false

  // Check if lockout window has expired
  if (Date.now() > entry.resetTime) {
    failedLoginAttempts.delete(key)
    return false
  }

  // Still locked out
  return entry.count >= MAX_FAILED_ATTEMPTS
}

/**
 * Record a failed login attempt
 * Returns the number of failed attempts
 */
export function recordFailedLoginAttempt(email: string): number {
  const key = `login:${email.toLowerCase()}`
  const now = Date.now()

  let entry = failedLoginAttempts.get(key)

  if (!entry || now > entry.resetTime) {
    // New attempt window
    entry = {
      count: 1,
      resetTime: now + LOCKOUT_WINDOW_MS
    }
  } else {
    // Increment within current window
    entry.count++
  }

  failedLoginAttempts.set(key, entry)

  // Cleanup expired entries periodically
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    cleanupExpiredAttempts()
    lastCleanup = now
  }

  return entry.count
}

/**
 * Clear failed attempts for an email (call on successful login)
 */
export function clearFailedLoginAttempts(email: string): void {
  const key = `login:${email.toLowerCase()}`
  failedLoginAttempts.delete(key)
}

/**
 * Get remaining attempts before lockout
 */
export function getRemainingLoginAttempts(email: string): number {
  const key = `login:${email.toLowerCase()}`
  const entry = failedLoginAttempts.get(key)

  if (!entry || Date.now() > entry.resetTime) {
    return MAX_FAILED_ATTEMPTS
  }

  return Math.max(0, MAX_FAILED_ATTEMPTS - entry.count)
}

/**
 * Get lockout time remaining (in milliseconds)
 */
export function getLockoutTimeRemaining(email: string): number {
  const key = `login:${email.toLowerCase()}`
  const entry = failedLoginAttempts.get(key)

  if (!entry || Date.now() > entry.resetTime) {
    return 0
  }

  return Math.max(0, entry.resetTime - Date.now())
}

/**
 * Clean up expired lockout entries to prevent memory leaks
 */
function cleanupExpiredAttempts(): void {
  const now = Date.now()
  let cleaned = 0

  for (const [key, entry] of failedLoginAttempts.entries()) {
    if (now > entry.resetTime) {
      failedLoginAttempts.delete(key)
      cleaned++
    }
  }

  if (cleaned > 0) {
    console.log(`[Auth Rate Limit] Cleaned up ${cleaned} expired entries`)
  }
}

/**
 * Get statistics (for monitoring/debugging)
 */
export function getAuthRateLimitStats(): {
  lockedOutCount: number
  totalEntries: number
  oldestResetTime: number | null
} {
  const now = Date.now()
  let lockedOutCount = 0
  let oldestResetTime: number | null = null

  for (const entry of failedLoginAttempts.values()) {
    if (now < entry.resetTime) {
      lockedOutCount++
      if (oldestResetTime === null || entry.resetTime < oldestResetTime) {
        oldestResetTime = entry.resetTime
      }
    }
  }

  return {
    lockedOutCount,
    totalEntries: failedLoginAttempts.size,
    oldestResetTime
  }
}
