import Link from 'next/link';
import { t } from '@sc/shared';
import { Logo } from '@/components/logo';
import { linkButton } from '@/components/site/link-button';

export const metadata = { title: t('notFound.title') };

/** Custom 404 for every unknown URL (and notFound() calls). */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div className="sc-stagger flex flex-col items-center gap-4 rounded-2xl bg-surface p-8 shadow-float sm:p-12">
        <p aria-hidden className="font-heading text-display font-extrabold text-orange-text">
          404
        </p>
        <h1 className="font-heading text-h1 font-bold text-navy-900">{t('notFound.title')}</h1>
        <p className="text-body text-muted-strong">{t('notFound.text')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className={linkButton('primary')}>
            {t('notFound.home')}
          </Link>
          <Link href="/contact" className={linkButton('ghost')}>
            {t('site.nav.contact')}
          </Link>
        </div>
      </div>
    </main>
  );
}
