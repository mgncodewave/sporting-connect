'use client';

import { useActionState } from 'react';
import { t } from '@sc/shared';
import { Alert, Button } from '@sc/ui';
import { keepValues } from '@/components/keep-values';
import { importMembersAction, type ImportState } from '@/lib/members/actions';

const FIELD_LABEL: Record<string, string> = {
  first_name: 'member.firstName',
  last_name: 'member.lastName',
  gender: 'member.gender',
  birth_date: 'member.birthDate',
  phone: 'member.phone',
  email: 'member.email',
  address: 'member.address',
  member_type: 'member.type',
  joined_on: 'member.joinedOn',
  identity: 'member.identity',
  guardian: 'member.guardian',
};
const MAX_SHOWN = 50;

/**
 * M03-05 import in three steps on one form: choose the file, check it (preview), import the valid rows (report).
 * The same file input is submitted twice; the server re-validates it each time.
 */
export function ImportForm({ orgId, templateHref }: { orgId: string; templateHref: string }) {
  const [state, action, pending] = useActionState<ImportState, FormData>(importMembersAction, {});
  const step = state.step === 'done' ? 3 : state.step === 'checked' ? 2 : 1;
  const issues = state.issues ?? [];

  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-6">
      <input type="hidden" name="organizationId" value={orgId} />
      <ol className="flex flex-wrap gap-2" aria-label={t('import.title')}>
        {(['import.step1', 'import.step2', 'import.step3'] as const).map((k, i) => (
          <li
            key={k}
            aria-current={step === i + 1 ? 'step' : undefined}
            className="rounded-full border border-line px-4 py-2 text-app text-muted-strong transition-colors aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
          >
            {t(k)}
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2">
        <label htmlFor="i-file" className="text-app font-medium text-ink">
          {t('import.file')}
        </label>
        <input
          id="i-file"
          name="file"
          type="file"
          required
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          aria-describedby="i-file-hint"
          className="min-h-11 rounded-xl border border-dashed border-line bg-surface p-3 text-app file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-navy-100 file:px-5 file:font-semibold file:text-navy-900"
        />
        <p id="i-file-hint" className="text-caption text-muted-strong">
          {t('import.hint')}{' '}
          <a href={templateHref} className="text-link underline">
            {t('import.template')}
          </a>
        </p>
      </div>

      {state.error && <Alert tone="error">{t(state.error)}</Alert>}

      {state.step && (
        <dl className="sc-stagger grid gap-3 sm:grid-cols-3">
          {[
            ['import.total', state.total],
            [
              state.step === 'done' ? 'import.inserted' : 'import.valid',
              state.step === 'done' ? state.inserted : state.valid,
            ],
            ['import.errors', issues.length],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-navy-100 p-4">
              <dt className="text-caption text-navy-900">{t(k as string)}</dt>
              <dd className="font-heading text-h2 font-bold text-navy-900 tabular-nums">{v ?? 0}</dd>
            </div>
          ))}
        </dl>
      )}
      {state.step === 'done' && <Alert tone="success">{t('import.done')}</Alert>}

      {issues.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-app">
            <thead className="text-caption text-muted-strong">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">
                  {t('import.line')}
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  {t('import.field')}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {t('import.reason')}
                </th>
              </tr>
            </thead>
            <tbody>
              {issues.slice(0, MAX_SHOWN).map((i) => (
                <tr key={`${i.row}-${i.field}`} className="border-t border-line">
                  <td className="py-2 pr-4 tabular-nums">{i.row}</td>
                  <td className="py-2 pr-4">{i.field ? t(FIELD_LABEL[i.field] ?? 'import.invalidValue') : '—'}</td>
                  <td className="py-2">{t(i.code)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {issues.length > MAX_SHOWN && <p className="mt-2 text-caption text-muted-strong">{t('import.moreErrors')}</p>}
        </div>
      )}

      <p className="text-caption text-muted-strong">{t('import.consentNote')}</p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="check" variant={step === 1 ? 'primary' : 'ghost'} loading={pending}>
          {t('import.check')}
        </Button>
        {state.step === 'checked' && (state.valid ?? 0) > 0 && (
          <Button type="submit" name="intent" value="import" loading={pending}>
            {t('import.confirm')}
          </Button>
        )}
      </div>
    </form>
  );
}
