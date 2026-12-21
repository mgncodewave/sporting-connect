'use client';

import { useActionState } from 'react';
import { PERMISSIONS, t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { createRoleAction } from '@/lib/org/actions';
import type { FormState } from '@/lib/forms';

const modules = [...new Set(PERMISSIONS.map((p) => p.split('.')[0]!))];

/** M01-04: only permissions the current user holds are offered (the database enforces it anyway). */
export function RoleForm({ organizationId, grantable }: { organizationId: string; grantable: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRoleAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="organizationId" value={organizationId} />
      <TextField id="role-name" name="name" required label={t('roles.name')} error={fe.name && t(fe.name)} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-app font-medium text-ink">{t('roles.permissions')}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {modules.map((m) => (
            <div key={m} className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-2">
              <span className="min-w-28 text-app font-semibold text-navy-900">{t(`module.${m}`)}</span>
              {(['read', 'write'] as const)
                .map((a) => `${m}.${a}`)
                .filter((p) => (PERMISSIONS as readonly string[]).includes(p))
                .map((p) => (
                  <label key={p} className="inline-flex min-h-11 items-center gap-2 text-app">
                    <input
                      type="checkbox"
                      name="permissions"
                      value={p}
                      disabled={!grantable.includes(p)}
                      className="size-5 accent-navy-900"
                    />
                    {t(p.endsWith('.read') ? 'perm.read' : 'perm.write')}
                  </label>
                ))}
            </div>
          ))}
        </div>
        {fe.permissions && <p className="text-caption text-error-strong">{t(fe.permissions)}</p>}
      </fieldset>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      {state.success && <Alert tone="success">{t(state.success)}</Alert>}
      <Button type="submit" loading={pending} className="self-start">
        {t('roles.create')}
      </Button>
    </form>
  );
}
