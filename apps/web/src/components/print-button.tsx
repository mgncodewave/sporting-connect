'use client';

import { Button } from '@sc/ui';

export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" variant="ghost" onClick={() => window.print()} className="print:hidden">
      {label}
    </Button>
  );
}
