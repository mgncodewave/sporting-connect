'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { signUpAction, type FormState } from '@/lib/auth/actions';

export function SignUpForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUpAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="firstName"
          name="firstName"
          autoComplete="given-name"
          required
          label={t('auth.firstName')}
          error={fe.firstName && t(fe.firstName)}
        />
        <TextField
          id="lastName"
          name="lastName"
          autoComplete="family-name"
          required
          label={t('auth.lastName')}
          error={fe.lastName && t(fe.lastName)}
        />
      </div>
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
        reveal={{ show: t('auth.showPassword'), hide: t('auth.hidePassword') }}
        autoComplete="new-password"
        required
        minLength={12}
        label={t('auth.password')}
        hint={t('auth.passwordHint')}
        error={fe.password && t(fe.password)}
      />
      <Button type="submit" loading={pending} className="mt-2 w-full">
        {t('auth.signUp')}
      </Button>
      <p className="text-center text-app text-muted">
        {t('auth.hasAccount')}{' '}
        <Link
          href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'}
          className="font-semibold text-link underline-offset-4 hover:underline"
        >
          {t('auth.signIn')}
        </Link>
      </p>
    </form>
  );
}
