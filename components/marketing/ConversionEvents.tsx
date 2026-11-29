'use client'
import { useEffect } from 'react'

// No storage, network request or personal data. An analytics adapter can listen
// later, once its consent requirements have been decided.
export function trackConversion(event: string, placement: string) {
  window.dispatchEvent(new CustomEvent('chiussi:conversion', { detail: { event, placement, path: window.location.pathname } }))
}

export default function ConversionEvents() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest<HTMLElement>('[data-conversion]')
      if (link) trackConversion(link.dataset.conversion || 'contact_click', link.dataset.placement || 'page')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return null
}
