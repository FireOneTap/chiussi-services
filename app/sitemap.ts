import type { MetadataRoute } from 'next'
import { business, services } from '@/lib/business'
export default function sitemap(): MetadataRoute.Sitemap { return ['', '/tarifs','/zones-intervention','/tickets','/mentions',...services.map(service=>`/services/${service.slug}`)].map(path=>({url:business.url+path,changeFrequency:'monthly' as const,priority:path===''?1:path==='/mentions'?.2:.8})) }
