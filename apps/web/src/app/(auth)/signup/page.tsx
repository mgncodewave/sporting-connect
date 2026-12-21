import type { Metadata } from 'next';
import { safeNextPath, t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { SignUpForm } from '@/components/sign-up-form';

export const metadata: Metadata = { title: t('auth.signUp') };

export default async function SignUpPage({ searchParams }: PageProps<'/signup'>) {
  const next = safeNextPath((await searchParams).next);
  return (
    <AuthShell title={t('auth.signUp')}>
      <SignUpForm next={next === '/app' ? undefined : next} />
    </AuthShell>
  );
}
