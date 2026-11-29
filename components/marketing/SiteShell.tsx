import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, ArrowRight, Phone, Menu, MapPin } from 'lucide-react'
import { business } from '@/lib/business'
import ConversionEvents from './ConversionEvents'
import BusinessHours from './BusinessHours'
import ConversionConsent, { MeasurementPreferences } from '@/components/ConversionConsent'

export function Brand() {
  return <Link className="brand" href="/" aria-label="Chiussi Services Numériques — accueil"><Image className="brand-logo" src="/brand/chiussi-logo-officiel.png" width={48} height={48} sizes="48px" alt="" /><span className="brand-type">CHIUSSI<span>SERVICES NUMÉRIQUES</span></span></Link>
}

export function ContactButtons({ placement = 'page', dark = false }: { placement?: string; dark?: boolean }) {
  return <div className="contact-buttons"><Link href="/tickets" className="button button-cyan" data-conversion="quote_click" data-placement={placement}>Demander un devis <ArrowUpRight size={19} aria-hidden="true" /></Link><a href={business.phoneHref} className={`button ${dark ? 'button-ghost' : 'button-outline'}`} data-conversion="call_click" data-placement={placement}><Phone size={17} aria-hidden="true" />{business.phone}</a></div>
}

export function ContactBanner() {
  return <section className="contact-banner"><div className="container contact-banner-inner"><div><span className="eyebrow light">On en parle ?</span><h2>Un souci informatique ?<br /><span>On commence par un échange.</span></h2><p>Décrivez votre besoin à Alexis. Nous choisissons ensemble la suite.</p></div><ContactButtons placement="bottom_cta" dark /></div></section>
}

export function SiteShell({ children, contact = true }: { children: ReactNode; contact?: boolean }) {
  return <div className="marketing"><a className="skip-link" href="#contenu">Aller au contenu</a><ConversionEvents /><ConversionConsent /><header className="site-header"><div className="container header-inner"><Brand /><nav className="desktop-nav" aria-label="Navigation principale"><Link href="/#services">Les services</Link><Link href="/tarifs">Les tarifs</Link><Link href="/zones-intervention">Près de chez vous</Link></nav><Link href="/tickets" className="header-contact" data-conversion="quote_click" data-placement="header">Parlons de votre besoin <ArrowUpRight size={16} aria-hidden="true" /></Link><details className="mobile-menu"><summary aria-label="Ouvrir le menu"><Menu size={24} aria-hidden="true" /></summary><nav aria-label="Navigation mobile"><Link href="/#services">Les services</Link><Link href="/tarifs">Les tarifs</Link><Link href="/zones-intervention">Près de chez vous</Link><Link href="/tickets">Demander un devis</Link></nav></details></div></header>{children}{contact && <ContactBanner />}<footer className="site-footer"><div className="container"><div className="footer-main"><div><Brand /><p>L’informatique, simplement.<br />À La Garde-Freinet et dans le Golfe de Saint-Tropez.</p><span className="footer-local"><MapPin size={16} aria-hidden="true" />{business.postalCode} {business.city}</span></div><div><span className="footer-title">Faisons connaissance</span><a href={business.phoneHref} data-conversion="call_click" data-placement="footer">{business.phone}<ArrowUpRight size={15} aria-hidden="true" /></a><a href={`mailto:${business.email}`} data-conversion="email_click" data-placement="footer">{business.email}<ArrowUpRight size={15} aria-hidden="true" /></a><a href={business.googleMapsUrl} target="_blank" rel="noopener noreferrer">Voir la fiche Google<ArrowUpRight size={15} aria-hidden="true" /></a><Link href="/tickets">Décrire mon besoin<ArrowRight size={15} aria-hidden="true" /></Link></div><div><span className="footer-title">À votre service</span><Link href="/tarifs">Prestations & tarifs</Link><Link href="/zones-intervention">Zones d’intervention</Link><Link href="/services/informatique-professionnels">Pour les professionnels</Link><div className="footer-hours"><span className="footer-title">Horaires sur rendez-vous</span><BusinessHours /><p>{business.appointmentNote}</p></div></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Chiussi Services Numériques · Alexis Chiussi EI</span><Link href="/mentions">Mentions légales & confidentialité</Link><MeasurementPreferences /></div></div></footer><div className="mobile-contact" aria-label="Contact rapide"><a href={business.phoneHref} data-conversion="call_click" data-placement="mobile_sticky"><Phone size={17} aria-hidden="true" />Appeler Alexis</a><Link href="/tickets" data-conversion="quote_click" data-placement="mobile_sticky">Demander un devis<ArrowUpRight size={17} aria-hidden="true" /></Link></div></div>
}
