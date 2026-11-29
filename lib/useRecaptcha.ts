'use client'

import { useState } from 'react'

export interface RecaptchaResult {
  token: string
  isLegitimate: boolean
}

/**
 * useRecaptchaV3 Hook - DISABLED
 * This hook is disabled. reCAPTCHA is not used.
 */
export function useRecaptchaV3() {
  const [widgetId] = useState<number | null>(null)


}
