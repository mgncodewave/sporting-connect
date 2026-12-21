'use client';

import { t } from '@sc/shared';
import { Alert, Button } from '@sc/ui';

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-12">
      <Alert tone="error">{t('error.generic')}</Alert>
      <Button variant="dark" onClick={reset}>
        Réessayer
      </Button>
    </div>
  );
}
