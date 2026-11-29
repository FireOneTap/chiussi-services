/**
 * Composant Meta/SEO réutilisable pour les pages
 */

import Head from 'next/head'

interface SEOProps {
  title: string
  description: string
  canonical?: string
  ogImage?: string
  ogType?: 'website' | 'article'
  noindex?: boolean
}

export function SEO({
  title,
  description,
  canonical,
  ogImage = 'https://chiussi-services.vercel.app/og-image.png',
  ogType = 'website',
  noindex = false,
}: SEOProps) {
  const fullTitle = `${title} | Chiussi Services`
  const url = canonical || 'https://chiussi-services.vercel.app'

  return (
    <Head>
      {/* Primary Meta Tags */}
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta name="theme-color" content="#1A2E44" />

      {/* Robots */}
      {noindex && <meta name="robots" content="noindex, nofollow" />}

      {/* Canonical */}
      {canonical && <link rel="canonical" href={canonical} />}

      {/* Open Graph */}
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:url" content={url} />

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {/* Apple */}
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

      {/* Additional */}
      <link rel="icon" href="/favicon.ico" />
    </Head>
  )
}

/**
 * Composant pour les structured data (JSON-LD)
 */
interface SchemaProps {
  type: 'LocalBusiness' | 'BreadcrumbList' | 'FAQPage'
  data: any
}

export function Schema({ type, data }: SchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': type,
    ...data,
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  )
}
