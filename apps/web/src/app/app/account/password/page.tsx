import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { PasswordForm } from '@/components/password-form';

export const metadata: Metadata = { title: t('account.passwordTitle') };

export default function PasswordPage() {
  return (
    <Card className="mx-auto max-w-2xl rounded-2xl p-6 sm:p-10">
      <h1 className="mb-6 text-h1 font-bold text-navy-900">{t('account.passwordTitle')}</h1>
      <PasswordForm />
    </Card>
  );
}
