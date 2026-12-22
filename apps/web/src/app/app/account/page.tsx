import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';

export const metadata: Metadata = { title: t('account.title') };

const link =
  'flex min-h-11 items-center justify-between rounded-lg border border-line px-4 py-3 text-app font-medium text-ink hover:border-line-strong';

export default function AccountPage() {
  return (
    <Card className="mx-auto max-w-2xl rounded-2xl p-6 sm:p-10">
      <h1 className="mb-6 text-h1 font-bold text-navy-900">{t('account.title')}</h1>
      <h2 className="mb-3 text-h3 font-bold text-navy-900">{t('account.security')}</h2>
      <div className="flex flex-col gap-2">
        <Link href="/app/account/password" className={link}>
          {t('account.passwordTitle')} <span aria-hidden>→</span>
        </Link>
        <Link href="/mfa?setup=1&next=/app/account" className={link}>
          {t('mfa.title')} <span aria-hidden>→</span>
        </Link>
      </div>
      <h2 className="mt-8 mb-3 text-h3 font-bold text-navy-900">{t('privacy.section')}</h2>
      <Link href="/app/account/data" className={link}>
        {t('privacy.title')} <span aria-hidden>→</span>
      </Link>
    </Card>
  );
}
