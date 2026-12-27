import type { MetadataRoute } from 'next'
import { business } from '@/lib/business'
export default function robots(): MetadataRoute.Robots { return { rules:{userAgent:'*',allow:'/',disallow:['/api/','/app','/dashboard','/users','/login','/planning','/statistiques','/debug-recaptcha']},sitemap:`${business.url}/sitemap.xml` } }
