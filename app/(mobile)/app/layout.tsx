import type { Metadata } from 'next'
import './app.css'
export const metadata: Metadata = { robots: { index: false, follow: false }, title: { absolute: 'Chiussi Gestion' }, manifest: '/gestion.webmanifest',
  icons: { icon: '/brand/gestion-192.png', apple: '/brand/gestion-192.png' }, appleWebApp: { capable: true, title: 'Chiussi', statusBarStyle: 'default' } }
export default function MobileLayout({ children }: { children: React.ReactNode }) { return <div className="ga">{children}</div> }
