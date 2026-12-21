'use client';

import { useState } from 'react';
import { t } from '@sc/shared';
import { Button } from '@sc/ui';

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="dark"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          setCopied(false); // Clipboard blocked: the link stays visible and selectable.
        }
      }}
    >
      <span aria-live="polite">{copied ? t('invite.copied') : t('invite.copy')}</span>
    </Button>
  );
}
