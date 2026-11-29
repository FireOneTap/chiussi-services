import type { Metadata } from 'next'
import AdminFrame from '@/components/admin/AdminFrame'
import './admin.css'
export const metadata: Metadata = { robots: { index: false, follow: false }, title: { absolute: 'Administration | Chiussi Services Numériques' } }
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <AdminFrame>{children}</AdminFrame> }
