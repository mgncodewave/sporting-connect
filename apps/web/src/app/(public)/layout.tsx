import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { PageTransition } from '@/components/page-transition';
import { ConsentBanner, ConsentSettingsButton } from '@/components/site/consent-banner';
import { SiteHeader } from '@/components/site/site-header';
import { env } from '@/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// The showcase pages are meant to be found: indexable, unlike the app (root layout: noindex).
export const metadata: Metadata = { robots: { index: true, follow: true } };

export default async function PublicLayout({ children }: LayoutProps<'/'>) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-8 px-4 py-6 lg:px-8">
      <SiteHeader authed={Boolean(data?.claims?.sub)} />
      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>
      <footer className="flex flex-col items-center justify-between gap-3 rounded-xl sm:rounded-full border border-glass-line bg-glass px-6 py-3 text-caption text-muted-strong shadow-float backdrop-blur-md sm:flex-row">
        <span>
          {t('site.footer.rights').replace('{year}', String(new Date().getFullYear()))} · {t('app.tagline')}
        </span>
        <nav aria-label={t('site.nav.label')} className="flex flex-wrap justify-center gap-x-4">
          <Link href="/contact" className="inline-flex min-h-11 items-center hover:text-navy-900">
            {t('site.nav.contact')}
          </Link>
          <Link href="/mentions-legales" className="inline-flex min-h-11 items-center hover:text-navy-900">
            {t('site.footer.legal')}
          </Link>
          <Link href="/confidentialite" className="inline-flex min-h-11 items-center hover:text-navy-900">
            {t('site.footer.privacy')}
          </Link>
          <Link href="/cgu" className="inline-flex min-h-11 items-center hover:text-navy-900">
            {t('site.footer.terms')}
          </Link>
          <ConsentSettingsButton />
        </nav>
      </footer>
      <ConsentBanner analyticsToken={env.CF_ANALYTICS_TOKEN} />
    </div>
  );
}
