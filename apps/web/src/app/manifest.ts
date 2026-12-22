import type { MetadataRoute } from 'next';
import { t } from '@sc/shared';

/** PWA: installable on Android home screens. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sporting Connect',
    short_name: 'Sporting Connect',
    description: t('app.tagline'),
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#F4F6FB',
    theme_color: '#0B2D6B',
    lang: 'fr',
    icons: [
      { src: '/icons/favicon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/favicon-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/favicon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
