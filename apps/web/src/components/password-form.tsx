'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { updatePasswordAction, type FormState } from '@/lib/auth/actions';

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex max-w-md flex-col gap-4" noValidate>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      {state.success && <Alert tone="success">{t(state.success)}</Alert>}
      <TextField
        id="password"
        name="password"
        type="password"
        reveal={{ show: t('auth.showPassword'), hide: t('auth.hidePassword') }}
        autoComplete="new-password"
        required
        minLength={12}
        label={t('account.newPassword')}
        hint={t('auth.passwordHint')}
        error={fe.password && t(fe.password)}
      />
      <TextField
        id="confirm"
        name="confirm"
        type="password"
        reveal={{ show: t('auth.showPassword'), hide: t('auth.hidePassword') }}
        autoComplete="new-password"
        required
        label={t('account.confirmPassword')}
        error={fe.confirm && t(fe.confirm)}
      />
      <Button type="submit" loading={pending}>
        {t('account.savePassword')}
      </Button>
    </form>
  );
}
