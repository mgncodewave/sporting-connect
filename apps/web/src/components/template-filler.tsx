'use client';

import { useState } from 'react';
import { fillTemplate, t, type TemplateVariable } from '@sc/shared';
import { TextField } from '@sc/ui';
import { PrintButton } from '@/components/print-button';

export function TemplateFiller({
  body,
  variables,
  defaults,
}: {
  body: string;
  variables: TemplateVariable[];
  defaults: Record<string, string>;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(variables.map((v) => [v.key, defaults[v.key] ?? ''])),
  );
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] print:block">
      <fieldset className="grid grid-cols-[minmax(0,1fr)] content-start gap-4 print:hidden">
        <legend className="mb-2 text-h3 font-bold text-navy-900">{t('legal.fill')}</legend>
        {variables.map((v) => (
          <TextField
            key={v.key}
            id={`v-${v.key}`}
            name={v.key}
            label={v.label}
            maxLength={300}
            value={values[v.key] ?? ''}
            onChange={(e) => setValues((prev) => ({ ...prev, [v.key]: e.target.value }))}
          />
        ))}
        <p className="text-caption text-muted-strong">{t('legal.localOnly')}</p>
        <PrintButton label={t('legal.print')} />
      </fieldset>
      <section
        aria-label={t('legal.preview')}
        className="rounded-xl border border-line bg-surface p-6 print:border-0 print:p-0"
      >
        <div className="whitespace-pre-line text-body text-ink">{fillTemplate(body, values)}</div>
      </section>
    </div>
  );
}
