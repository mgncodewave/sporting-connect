import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { emailSchema, t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { VerifyForm } from '@/components/verify-form';
import { readPendingEmail } from '@/lib/auth/pending-email';

export const metadata: Metadata = { title: t('auth.resetTitle') };

export default async function ResetPasswordPage() {
  const parsed = emailSchema.safeParse(await readPendingEmail());
  if (!parsed.success) redirect('/forgot-password');
  return (
    <AuthShell title={t('auth.resetTitle')}>
      <VerifyForm email={parsed.data} kind="recovery" />
    </AuthShell>
  );
}
