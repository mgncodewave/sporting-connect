'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { verifyMfaAction, type FormState } from '@/lib/auth/actions';

export function MfaForm({ factorId, next, mode }: { factorId: string; next: string; mode: 'enroll' | 'challenge' }) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyMfaAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="mode" value={mode} />
      <TextField
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        required
        label={t('mfa.code')}
        error={fe.code && t(fe.code)}
      />
      <Button type="submit" loading={pending} className="w-full">
        {mode === 'enroll' ? t('mfa.activate') : t('mfa.challenge')}
      </Button>
    </form>
  );
}
