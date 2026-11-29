import { Inter } from 'next/font/google'
import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import { business } from '@/lib/business'
import './globals.css'

const inter = Inter({ subsets: ['latin'], display: 'swap' })
export const metadata: Metadata = {
  metadataBase: new URL(business.url),
  title: { default: 'Chiussi Services Numériques · Informatique dans le Golfe de Saint-Tropez', template: '%s | Chiussi Services Numériques' },
  description: 'Dépannage informatique et accompagnement à La Garde-Freinet et dans le Golfe de Saint-Tropez. Particuliers et professionnels : contactez Alexis Chiussi.',
  applicationName: business.name,
  authors: [{ name: business.owner }],
  openGraph: { siteName: business.name, locale: 'fr_FR', type: 'website', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: business.name }] },
  twitter: { card: 'summary_large_image', images: ['/opengraph-image'] },
}
export const viewport: Viewport = { themeColor: '#102938', width: 'device-width', initialScale: 1 }
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className={inter.className}>{children}</body></html>
}
