/**
 * Audit Logging System
 * Enregistre tous les événements critiques pour conformité & debugging
 */

export type AuditAction = 
  | 'TICKET_CREATED'
  | 'TICKET_UPDATED'
  | 'LOGIN_ATTEMPT'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT_SUCCESS'
  | 'RATE_LIMIT_EXCEEDED'
  | 'SECURITY_VIOLATION'

export interface AuditLog {
  timestamp: string
  action: AuditAction
  userId?: string
  ipAddress: string
  userAgent?: string
  data: Record<string, unknown>
  severity: 'INFO' | 'WARNING' | 'ERROR'
}

/**
 * Logger pour audit trail
 */
export async function logAudit(audit: Omit<AuditLog, 'timestamp'>): Promise<void> {
  const log: AuditLog = {
    ...audit,
    timestamp: new Date().toISOString()
  }

  // Log en console (pour développement)
  const color = {
    INFO: '\x1b[36m',    // cyan
    WARNING: '\x1b[33m', // yellow
    ERROR: '\x1b[31m'    // red
  }[log.severity]
  
  const reset = '\x1b[0m'
  // eslint-disable-next-line no-console
  console.log(
    `${color}[${log.severity}]${reset} ${log.timestamp} | ${log.action} | IP: ${log.ipAddress}`,
    log.data
  )

  // ✅ TODO Phase 2: Envoyer à Sentry ou service d'audit externe
  // await sentry.captureMessage(JSON.stringify(log))
  
  // ✅ TODO Phase 2: Insérer dans table audit_logs Supabase
  // await supabase.from('audit_logs').insert([log])

  // ✅ TODO Phase 2: Alertes temps réel pour violations
  // if (log.severity === 'ERROR') {
  //   await notifySecurityTeam(log)
  // }
}

/**
 * Wrapper pour les événements d'authentification
 */
export async function logAuthEvent(
  action: 'LOGIN_ATTEMPT' | 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | 'LOGOUT_SUCCESS',
  ipAddress: string,
  email: string,
  userAgent?: string
): Promise<void> {
  await logAudit({
    action,
    ipAddress,
    userAgent,
    severity: action === 'LOGIN_FAILED' ? 'WARNING' : 'INFO',
    data: {
      email,
      timestamp: new Date().toISOString()
    }
  })
}

/**
 * Wrapper pour les événements de ticket
 */
export async function logTicketEvent(
  action: 'TICKET_CREATED' | 'TICKET_UPDATED',
  ipAddress: string,
  ticketId: string,
  email: string,
  userAgent?: string
): Promise<void> {
  await logAudit({
    action,
    ipAddress,
    userAgent,
    severity: 'INFO',
    data: {
      ticketId,
      email,
      timestamp: new Date().toISOString()
    }
  })
}

/**
 * Wrapper pour les violations de sécurité
 */
export async function logSecurityViolation(
  ipAddress: string,
  reason: string,
  details?: Record<string, unknown>
): Promise<void> {
  await logAudit({
    action: 'SECURITY_VIOLATION',
    ipAddress,
    severity: 'ERROR',
    data: {
      reason,
      ...details
    }
  })
}

/**
 * Wrapper pour rate limit exceeded
 */
export async function logRateLimitExceeded(
  ipAddress: string,
  endpoint: string,
  remaining: number
): Promise<void> {
  await logAudit({
    action: 'RATE_LIMIT_EXCEEDED',
    ipAddress,
    severity: 'WARNING',
    data: {
      endpoint,
      remaining,
      timestamp: new Date().toISOString()
    }
  })
}
