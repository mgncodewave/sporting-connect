'use client';

import { useActionState, type ReactNode } from 'react';
import { t } from '@sc/shared';
import { Alert, Button } from '@sc/ui';
import { keepValues } from '@/components/keep-values';
import type { FormState } from '@/lib/forms';

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/**
 * Form shell for server-rendered fields: hidden ids, submit button, and one message list
 * (each validation message names its field, so a summary is enough). Values survive errors.
 */
export function SimpleForm({
  action,
  fields,
  submit,
  className = 'grid gap-4 sm:grid-cols-2',
  variant = 'primary',
  children,
}: {
  action: Action;
  fields: Record<string, string>;
  submit: string;
  className?: string;
  variant?: 'primary' | 'dark' | 'ghost';
  children?: ReactNode;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const errors = [...new Set(Object.values(state.fieldErrors ?? {}))];
  return (
    <form onSubmit={keepValues(run)} className={className} noValidate>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      {(state.error || errors.length > 0) && (
        <div className="sm:col-span-full">
          <Alert tone="error">
            {state.error ? (
              t(state.error)
            ) : (
              <ul>
                {errors.map((e) => (
                  <li key={e}>{t(e)}</li>
                ))}
              </ul>
            )}
          </Alert>
        </div>
      )}
      {state.success && (
        <div className="sm:col-span-full">
          <Alert tone="success">{t(state.success)}</Alert>
        </div>
      )}
      <div className="sm:col-span-full">
        <Button type="submit" variant={variant} loading={pending}>
          {submit}
        </Button>
      </div>
    </form>
  );
}
