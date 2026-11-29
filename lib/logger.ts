/**
 * Logger structuré avec contexte
 * Permet des logs cohérents, traçables et facilement monitorés
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogContext {
  userId?: string
  ip?: string
  endpoint?: string
  requestId?: string
  [key: string]: any
}

class Logger {
  private isDev = process.env.NODE_ENV === 'development'

  private formatTimestamp(): string {
    return new Date().toISOString()
  }

  private log(
    level: LogLevel,
    message: string,
    context?: LogContext,
    error?: Error
  ): void {
    const timestamp = this.formatTimestamp()
    const contextStr = context ? ` | ${JSON.stringify(context)}` : ''
    const errorStr = error ? ` | ${error.message}` : ''

    const logEntry = {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(context && { context }),
      ...(error && {
        error: {
          message: error.message,
          stack: this.isDev ? error.stack : undefined,
        },
      }),
    }

    const output = `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}${errorStr}`

    switch (level) {
      case 'debug':
        if (this.isDev) console.debug(output, logEntry)
        break
      case 'info':
        console.log(output, logEntry)
        break
      case 'warn':
        console.warn(output, logEntry)
        break
      case 'error':
        console.error(output, logEntry)
        break
    }

    // TODO: Envoyer à Sentry, LogRocket ou autre service en production
    // if (!this.isDev) {
    //   sentryClient.captureMessage(message, level)
    // }
  }

  debug(message: string, context?: LogContext): void {
    this.log('debug', message, context)
  }

  info(message: string, context?: LogContext): void {
    this.log('info', message, context)
  }

  warn(message: string, context?: LogContext): void {
    this.log('warn', message, context)
  }

  error(message: string, error?: Error, context?: LogContext): void {
    this.log('error', message, context, error)
  }
}

export const logger = new Logger()
