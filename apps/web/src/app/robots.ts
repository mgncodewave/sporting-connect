import type { MetadataRoute } from 'next';

/** Only the showcase pages are for search engines; the app itself stays out (also noindex). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/app', '/mfa', '/invite', '/share', '/api'] } };
}
