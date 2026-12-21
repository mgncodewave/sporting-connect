'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { createInvitationAction } from '@/lib/org/actions';
import type { FormState } from '@/lib/forms';
import { CopyButton } from './copy-button';
import { SelectField } from './select-field';

export function InviteForm({
  organizationId,
  roles,
}: {
  organizationId: string;
  roles: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createInvitationAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <div className="flex flex-col gap-4">
      <form
        action={action}
        className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end"
        noValidate
      >
        <input type="hidden" name="organizationId" value={organizationId} />
        <TextField
          id="invite-email"
          name="email"
          type="email"
          autoComplete="off"
          required
          label={t('invite.email')}
          defaultValue={state.inviteLink ? '' : state.email}
          error={fe.email && t(fe.email)}
        />
        <SelectField id="invite-role" name="roleId" label={t('invite.role')} error={fe.roleId && t(fe.roleId)}>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </SelectField>
        <Button type="submit" loading={pending}>
          {t('invite.create')}
        </Button>
      </form>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      {state.inviteLink && (
        <div className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4">
          <Alert tone="success">{t('invite.created')}</Alert>
          <input
            readOnly
            aria-label={t('invite.copy')}
            value={state.inviteLink}
            data-testid="invite-link"
            className="min-h-11 w-full rounded-full border border-line bg-surface px-4 text-caption text-ink"
          />
          <div className="flex flex-wrap gap-2">
            <CopyButton value={state.inviteLink} />
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${t('invite.shareText')} ${state.inviteLink}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-6 text-app font-semibold text-navy-900 hover:border-line-strong"
            >
              {t('invite.whatsapp')}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
