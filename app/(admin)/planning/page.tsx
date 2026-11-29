import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import AdminCalendar from '@/components/AdminCalendar'

export default function PlanningPage() {
  return <>
    <div className="admin-page-heading">
      <div><h1>Votre planning</h1><p>Une vue claire de vos interventions et des clients à retrouver.</p></div>
      <Link href="/dashboard" className="admin-button"><ArrowUpRight size={17} />Planifier une demande</Link>
    </div>
    <AdminCalendar />
  </>
}
