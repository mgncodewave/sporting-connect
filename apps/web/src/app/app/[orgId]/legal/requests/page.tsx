import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEGAL_PRIORITIES, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { openLegalRequestAction } from '@/lib/legal/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.requests') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

interface RequestRow {
  id: string;
  subject: string;
  status: 'open' | 'in_progress' | 'answered' | 'closed';
  opened_at: string;
  professional_specialty: string | null;
}

/** M09-04: legal managers only (requests may hold sensitive matters). */
export default async function LegalRequestsPage({ params }: PageProps<'/app/[orgId]/legal/requests'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('legal.write')) notFound();
  const { data, error } = await supabase.rpc('list_legal_requests', { p_org: org.id });
  if (error) throw new Error('legal.load_failed');
  const rows = (data ?? []) as RequestRow[]; // untyped client: rows of list_legal_requests

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {t('legal.requests')}
        </h1>
        {rows.length === 0 ? (
          <p className="mt-6 text-app text-muted-strong">{t('legal.noRequests')}</p>
        ) : (
          <ul className="mt-6 flex flex-col gap-2">
            {rows.map((q) => (
              <li key={q.id}>
                <Link
                  href={`/app/${org.id}/legal/requests/${q.id}`}
                  className="flex min-h-11 flex-col rounded-xl border border-line p-3 text-app hover:bg-canvas"
                >
                  <span className="font-semibold text-navy-900">{q.subject}</span>
                  <span className="text-caption text-muted-strong">
                    {t(`legal.status.${q.status}`)} · {dmy(q.opened_at)}
                    {q.professional_specialty && ` · ${t('legal.expert')} : ${q.professional_specialty}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="rounded-2xl">
        <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('legal.newRequest')}</h2>
        <SimpleForm
          action={openLegalRequestAction}
          fields={{ organizationId: org.id }}
          submit={t('legal.send')}
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
        >
          <TextField id="lr-subject" name="subject" required maxLength={150} label={t('legal.subject')} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="lr-desc" className="text-app font-medium text-ink">
              {t('legal.description')}
            </label>
            <textarea
              id="lr-desc"
              name="description"
              required
              maxLength={4000}
              rows={5}
              className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
            />
          </div>
          <SelectField id="lr-prio" name="priority" defaultValue="normal" label={t('legal.priority')}>
            {LEGAL_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`legal.priority.${p}`)}
              </option>
            ))}
          </SelectField>
        </SimpleForm>
      </Card>
    </div>
  );
}
