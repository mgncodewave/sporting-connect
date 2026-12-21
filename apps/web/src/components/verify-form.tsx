'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { verifyOtpAction, type FormState } from '@/lib/auth/actions';

export function VerifyForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyOtpAction, { email });
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Alert tone="info">{t('auth.otpSent')}</Alert>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <input type="hidden" name="email" value={state.email ?? email} />
      <TextField
        id="token"
        name="token"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        label={t('auth.otp')}
        error={(fe.token && t(fe.token)) || (fe.email && t(fe.email))}
      />
      <Button type="submit" loading={pending} className="w-full">
        {t('auth.verify')}
      </Button>
    </form>
  );
}
