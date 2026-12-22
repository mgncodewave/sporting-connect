import type { Metadata } from 'next';
import { safeNextPath, t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { ClearOfflineCache } from '@/components/offline';
import { SignInForm } from '@/components/sign-in-form';

export const metadata: Metadata = { title: t('auth.signIn') };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const next = safeNextPath((await searchParams).next);
  return (
    <AuthShell title={t('auth.signIn')}>
      <ClearOfflineCache />
      <SignInForm next={next === '/app' ? undefined : next} />
    </AuthShell>
  );
}
