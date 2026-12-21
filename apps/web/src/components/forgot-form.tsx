'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { forgotPasswordAction, type FormState } from '@/lib/auth/actions';

export function ForgotForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <p className="text-body text-muted-strong">{t('auth.forgotIntro')}</p>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <TextField
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        label={t('auth.email')}
        defaultValue={state.email}
        error={state.fieldErrors?.email && t(state.fieldErrors.email)}
      />
      <Button type="submit" loading={pending} className="w-full">
        {t('auth.sendCode')}
      </Button>
      <Link href="/login" className="text-center text-app font-semibold text-link underline-offset-4 hover:underline">
        {t('auth.signIn')}
      </Link>
    </form>
  );
}
