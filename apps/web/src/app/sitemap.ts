import type { MetadataRoute } from 'next';
import { env } from '@/env';

const PAGES = [
  '/',
  '/fonctionnalites',
  '/tarifs',
  '/annuaire',
  '/contact',
  '/mentions-legales',
  '/confidentialite',
  '/cgu',
];

/** Public showcase pages only (the app is noindex and disallowed in robots.txt). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = env.SITE_URL ?? 'http://localhost:3000';
  return PAGES.map((path) => ({
    url: new URL(path, base).toString(),
    changeFrequency: 'monthly',
    priority: path === '/' ? 1 : 0.6,
  }));
}
