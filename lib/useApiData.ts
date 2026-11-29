/**
 * Hook personnalisé pour le cache des données admin
 * Utilise SWR pour gérer le cache, la révalidation et les erreurs
 */

'use client'

import useSWR from 'swr'
import { logger } from '@/lib/logger'

interface FetcherOptions {
  method?: string
  headers?: Record<string, string>
}

/**
 * Fetcher par défaut avec gestion des erreurs
 */
const fetcher = async (url: string, options?: FetcherOptions) => {
  try {
    const response = await fetch(url, {
      method: options?.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })

    if (!response.ok) {
      const error = new Error(`API Error: ${response.status}`)
      ;(error as any).status = response.status
      ;(error as any).response = await response.json()
      throw error
    }

    return await response.json()
  } catch (error) {
    logger.error('Fetcher error', error as Error, { url })
    throw error
  }
}

/**
 * Hook pour charger les tickets du dashboard
 */
export function useAdminTickets() {
  const { data, error, isLoading, mutate } = useSWR(
    '/api/admin/tickets',
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 60000, // 1 min
      focusThrottleInterval: 300000, // 5 min
      errorRetryCount: 3,
      errorRetryInterval: 5000,
      onError: (error) => {
        logger.error('Failed to load admin tickets', error as Error)
      },
    }
  )

  return {
    tickets: data?.tickets || [],
    count: data?.count || 0,
    isLoading,
    error,
    mutate,
  }
}

/**
 * Hook générique pour les requêtes API protégées
 */
export function useApiData<T>(
  endpoint: string | null,
  options?: {
    revalidateInterval?: number
    dedupingInterval?: number
  }
) {
  const { data, error, isLoading, mutate } = useSWR<T>(
    endpoint,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: options?.dedupingInterval || 60000,
      errorRetryCount: 2,
      onError: (error) => {
        logger.error('API request failed', error as Error, { 
          endpoint: endpoint || 'unknown' 
        })
      },
    }
  )

  return {
    data,
    isLoading,
    error,
    mutate,
  }
}
