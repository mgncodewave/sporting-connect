import type { MetadataRoute } from 'next';
import { env } from '@/env';

/** Only the showcase pages are for search engines; the app itself stays out (also noindex). */
export default function robots(): MetadataRoute.Robots {
  const base = env.SITE_URL ?? 'http://localhost:3000';
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/app', '/mfa', '/invite', '/share', '/api'] },
    sitemap: new URL('/sitemap.xml', base).toString(),
  };
}
