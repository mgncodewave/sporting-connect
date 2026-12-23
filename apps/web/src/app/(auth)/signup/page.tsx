import type { Metadata } from 'next';
import Link from 'next/link';
import { safeNextPath, t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { SignUpForm } from '@/components/sign-up-form';

export const metadata: Metadata = { title: t('auth.signUp') };

export default async function SignUpPage({ searchParams }: PageProps<'/signup'>) {
  const next = safeNextPath((await searchParams).next);
  return (
    <AuthShell title={t('auth.signUp')}>
      <SignUpForm next={next === '/app' ? undefined : next} />
      <p className="mt-4 text-caption text-muted-strong">
        {t('auth.consentPrefix')}{' '}
        <Link href="/cgu" className="font-semibold text-navy-900 underline underline-offset-2">
          {t('auth.consentTerms')}
        </Link>{' '}
        {t('auth.consentAnd')}{' '}
        <Link href="/confidentialite" className="font-semibold text-navy-900 underline underline-offset-2">
          {t('auth.consentPrivacy')}
        </Link>
        .
      </p>
    </AuthShell>
  );
}
