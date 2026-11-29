import type { Metadata } from 'next'
import { business } from './business'

export function pageMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: business.name, locale: 'fr_FR', type: 'website', images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: business.name }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
  }
}

export const businessSchema = {
  '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': `${business.url}/#business`,
  name: business.name, url: business.url, image: `${business.url}/opengraph-image`,
  sameAs: [business.googleMapsUrl],
  telephone: '+33662043891', email: business.email,
  identifier: { '@type': 'PropertyValue', propertyID: 'SIRET', value: business.siret },
  description: `Dépannage informatique, installation Wi-Fi et accompagnement numérique à La Garde-Freinet et dans le Golfe de Saint-Tropez. ${business.appointmentNote}`,
  address: { '@type': 'PostalAddress', addressLocality: business.city, postalCode: business.postalCode, addressCountry: 'FR' },
  areaServed: business.areas.map(name => ({ '@type': 'City', name })),
  // Schema.org hours are local to the business in France (Europe/Paris), including seasonal clock changes.
  openingHoursSpecification: business.openingHours.map(hours => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: hours.days.map(day => `https://schema.org/${day}`),
    opens: hours.opens,
    closes: hours.closes,
  })),
}

export const webSiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${business.url}/#website`,
  url: business.url,
  name: business.name,
  inLanguage: 'fr-FR',
  publisher: { '@id': `${business.url}/#business` },
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${business.url}${item.path}`,
    })),
  }
}

export function faqSchema(faqs: { question: string; answer: string }[]) {
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(faq => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } })) }
}
