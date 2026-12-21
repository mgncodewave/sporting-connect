import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { ForgotForm } from '@/components/forgot-form';

export const metadata: Metadata = { title: t('auth.forgotTitle') };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title={t('auth.forgotTitle')}>
      <ForgotForm />
    </AuthShell>
  );
}
