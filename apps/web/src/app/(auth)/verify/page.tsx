import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { emailSchema, t } from '@sc/shared';
import { AuthShell } from '@/components/auth-shell';
import { VerifyForm } from '@/components/verify-form';
import { readPendingEmail } from '@/lib/auth/pending-email';

export const metadata: Metadata = { title: t('auth.verify') };

export default async function VerifyPage() {
  const parsed = emailSchema.safeParse(await readPendingEmail());
  if (!parsed.success) redirect('/login');
  return (
    <AuthShell title={t('auth.verify')}>
      <VerifyForm email={parsed.data} />
    </AuthShell>
  );
}
