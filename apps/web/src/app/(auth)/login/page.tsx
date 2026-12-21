import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { SignInForm } from '@/components/sign-in-form';

export const metadata: Metadata = { title: t('auth.signIn') };

export default function LoginPage() {
  return (
    <AuthShell title={t('auth.signIn')}>
      <SignInForm />
    </AuthShell>
  );
}
