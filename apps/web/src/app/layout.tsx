import type { Metadata, Viewport } from 'next';
import { Inter, Montserrat } from 'next/font/google';
import { connection } from 'next/server';
import { t } from '@sc/shared';
import { Backdrop } from '@/components/backdrop';
import { SOCIAL } from '@/components/site/page-meta';
import { env } from '@/env';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '600', '700', '800'],
  variable: '--font-montserrat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Sporting Connect', template: '%s · Sporting Connect' },
  description: `Sporting Connect — ${t('app.tagline')}`,
  robots: { index: false, follow: false },
  metadataBase: new URL(env.SITE_URL ?? 'http://localhost:3000'),
  ...SOCIAL,
  ...(env.GOOGLE_SITE_VERIFICATION ? { verification: { google: env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: '#0B2D6B', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  // Per-request rendering so Next.js can apply the CSP nonce set by the proxy.
  await connection();
  return (
    <html lang="fr" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="antialiased">
        <Backdrop />
        {children}
      </body>
    </html>
  );
}
