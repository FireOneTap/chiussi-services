import { SiteShell } from '@/components/marketing/SiteShell'
import PageHero from '@/components/marketing/PageHero'
import { pageMetadata } from '@/lib/seo'
import TicketForm from './TicketForm'
import BusinessHours from '@/components/marketing/BusinessHours'
import { business } from '@/lib/business'
export const metadata = pageMetadata('Demander un devis informatique', 'Décrivez votre besoin à Alexis Chiussi : dépannage, Wi-Fi ou accompagnement à La Garde-Freinet et dans le Golfe de Saint-Tropez. Sans engagement.', '/tickets')
export default function TicketsPage() {
  return <SiteShell contact={false}><main id="contenu">
    <PageHero eyebrow="Parlons de votre besoin" title="Un premier échange, et on avance." description="Décrivez ce qui vous pose problème. Alexis vous recontactera pour préciser la solution, le tarif et les disponibilités." />
    <section className="section"><div className="container form-layout">
      <aside className="form-side">
        <h2>Pas besoin d’être expert pour expliquer.</h2>
        <p>Ordinateur lent, imprimante bloquée, Wi-Fi instable ou besoin d’apprendre : quelques mots suffisent.</p>
        <p>Vous préférez téléphoner ?<br /><a className="text-link" href={business.phoneHref} data-conversion="call_click" data-placement="form">{business.phone}</a></p>
        <div className="contact-availability">
          <h3>Vos créneaux d’intervention</h3>
          <BusinessHours />
          <p>{business.appointmentNote}</p>
          <p>Horaires en heure de France. Vous pouvez envoyer votre demande en ligne à tout moment.</p>
        </div>
        <p>La Garde-Freinet et le Golfe de Saint-Tropez.</p>
      </aside>
      <TicketForm />
    </div></section>
  </main></SiteShell>
}
