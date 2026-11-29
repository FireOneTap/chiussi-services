import { business } from '@/lib/business'

export default function BusinessHours() {
  return <dl className="business-hours">{business.openingHours.map(hours => <div key={hours.label}>
    <dt>{hours.label}</dt><dd>{hours.display}</dd>
  </div>)}</dl>
}
