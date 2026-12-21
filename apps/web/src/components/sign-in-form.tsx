'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { signInAction, type FormState } from '@/lib/auth/actions';

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <TextField
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        label={t('auth.email')}
        defaultValue={state.email}
        error={fe.email && t(fe.email)}
      />
      <TextField
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        label={t('auth.password')}
        error={fe.password && t(fe.password)}
      />
      <Button type="submit" loading={pending} className="mt-2 w-full">
        {t('auth.signIn')}
      </Button>
      <p className="text-center text-app text-muted">
        {t('auth.noAccount')}{' '}
        <Link href="/signup" className="font-semibold text-link underline-offset-4 hover:underline">
          {t('auth.signUp')}
        </Link>
      </p>
    </form>
  );
}
