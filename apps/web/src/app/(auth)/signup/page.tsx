import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { SignUpForm } from '@/components/sign-up-form';

export const metadata: Metadata = { title: t('auth.signUp') };

export default function SignUpPage() {
  return (
    <AuthShell title={t('auth.signUp')}>
      <SignUpForm />
    </AuthShell>
  );
}
