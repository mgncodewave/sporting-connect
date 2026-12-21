'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { verifyOtpAction, verifyRecoveryAction, type FormState } from '@/lib/auth/actions';

/** 6-digit email code: account confirmation (M01-01) or password recovery (M01-02). */
export function VerifyForm({
  email,
  next,
  kind = 'signup',
}: {
  email: string;
  next?: string;
  kind?: 'signup' | 'recovery';
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    kind === 'recovery' ? verifyRecoveryAction : verifyOtpAction,
    { email },
  );
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Alert tone="info">{t('auth.otpSent')}</Alert>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <input type="hidden" name="email" value={state.email ?? email} />
      {next && <input type="hidden" name="next" value={next} />}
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
        {kind === 'recovery' ? t('auth.resetContinue') : t('auth.verify')}
      </Button>
    </form>
  );
}
