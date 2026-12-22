'use client';

import { useActionState } from 'react';
import { SHARE_MAX_DAYS, t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { createShareLinkAction } from '@/lib/documents/actions';
import type { FormState } from '@/lib/forms';
import { CopyButton } from './copy-button';

/** M07-05: the link is returned once by the server and never stored in clear. */
export function ShareLinkForm({ organizationId, documentId }: { organizationId: string; documentId: string }) {
  const [state, run, pending] = useActionState<FormState, FormData>(createShareLinkAction, {});
  return (
    <div className="flex flex-col gap-3">
      <form action={run} className="flex flex-wrap items-end gap-3" noValidate>
        <input type="hidden" name="organizationId" value={organizationId} />
        <input type="hidden" name="documentId" value={documentId} />
        <TextField
          id="share-days"
          name="days"
          type="number"
          inputMode="numeric"
          min={1}
          max={SHARE_MAX_DAYS}
          defaultValue="7"
          label={t('share.days')}
          error={state.fieldErrors?.days && t(state.fieldErrors.days)}
        />
        <Button type="submit" variant="dark" loading={pending}>
          {t('share.create')}
        </Button>
      </form>
      {state.error && <Alert tone="error">{t(state.error)}</Alert>}
      {state.shareLink && (
        <Alert tone="success">
          <p>{t('share.created')}</p>
          <p className="mt-2 break-all font-mono text-caption" data-testid="share-link">
            {state.shareLink}
          </p>
          <div className="mt-2">
            <CopyButton value={state.shareLink} />
          </div>
        </Alert>
      )}
    </div>
  );
}
