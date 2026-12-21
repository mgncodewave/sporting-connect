'use client';

import { useActionState, type ReactNode } from 'react';
import { t } from '@sc/shared';
import { Button } from '@sc/ui';
import type { FormState } from '@/lib/forms';

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

/** Small form for one-click actions (revoke, remove, delete) with inline error feedback. */
export function ActionForm({
  action,
  fields,
  label,
  variant = 'ghost',
  children,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  variant?: 'primary' | 'dark' | 'ghost';
  children?: ReactNode;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={run} className="flex flex-wrap items-center gap-2">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <Button type="submit" variant={variant} loading={pending}>
        {label}
      </Button>
      {state.error && (
        <p role="alert" className="w-full text-caption text-error-strong">
          {t(state.error)}
        </p>
      )}
      {state.success && (
        <p role="status" className="w-full text-caption text-success-strong">
          {t(state.success)}
        </p>
      )}
    </form>
  );
}
