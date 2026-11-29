'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/lib/useAuth'
import { Clock } from 'lucide-react'

/**
 * SessionWarning Component
 * Warns users when their session is about to expire
 * Shows warning 5 minutes before token expiry
 */

export function SessionWarning() {
  const { tokenExpiresAt } = useAuth()
  const [showWarning, setShowWarning] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState<string>('')

  useEffect(() => {
    if (!tokenExpiresAt) return

    // Check warning status and update every second
    const updateWarning = () => {
      const now = Date.now()
      const timeUntilExpiry = tokenExpiresAt - now
      const warningThresholdMs = 5 * 60 * 1000 // 5 minutes

      // Show warning if within 5 minutes
      if (timeUntilExpiry > 0 && timeUntilExpiry < warningThresholdMs) {
        setShowWarning(true)

        // Format time remaining
        const minutes = Math.floor(timeUntilExpiry / (60 * 1000))
        const seconds = Math.floor((timeUntilExpiry % (60 * 1000)) / 1000)
        setTimeRemaining(`${minutes}m ${seconds}s`)
      } else if (timeUntilExpiry <= 0) {
        setShowWarning(false)
      } else {
        setShowWarning(false)
      }
    }

    updateWarning()
    const interval = setInterval(updateWarning, 1000)

    return () => clearInterval(interval)
  }, [tokenExpiresAt])

  if (!showWarning) return null

  return (
    <div className="fixed bottom-6 left-6 z-40 max-w-sm animate-pulse">
      <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-300 dark:border-yellow-700 rounded-lg p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 pt-0.5">
            <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-500" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-yellow-800 dark:text-yellow-300 text-sm">
              Session en cours d'expiration
            </h3>
            <p className="text-xs text-yellow-700 dark:text-yellow-400 mt-1">
              Votre session expire dans <span className="font-mono font-bold">{timeRemaining}</span>
            </p>
            <p className="text-xs text-yellow-700 dark:text-yellow-400 mt-2">
              Votre jeton sera automatiquement renouvelé. Si vous voyez cette alerte, actualisez la page.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
