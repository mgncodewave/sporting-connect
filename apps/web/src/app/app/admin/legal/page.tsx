import type { Metadata } from 'next';
import { CONTENT_STATUSES, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import {
  assignLegalRequestAction,
  setLegalContentStatusAction,
  setProfessionalStatusAction,
} from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('platform.legal') };

interface QueueRow {
  id: string;
  organization_name: string;
  country_id: string;
  subject: string;
  priority: string;
  opened_at: string;
  professional_id: string | null;
}
interface ProRow {
  id: string;
  country_id: string;
  full_name: string;
  specialty: string | null;
  status: string;
}
interface ContentRow {
  kind: 'resource' | 'template' | 'requirement';
  id: string;
  title: string;
  status: (typeof CONTENT_STATUSES)[number];
}

/** Legal assistance: assign requests to approved experts of the same country, approve experts, publish the country pack. */
export default async function AdminLegalPage() {
  const supabase = await createSupabaseServerClient();
  const [queue, pros, content] = await Promise.all([
    supabase.rpc('admin_legal_queue'),
    supabase.rpc('admin_professionals'),
    supabase.rpc('admin_legal_content'),
  ]);
  if (queue.error || pros.error || content.error) throw new Error('platform.load_failed');
  const experts = pros.data as ProRow[];
  const approved = experts.filter((p) => p.status === 'approved');

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4 rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">{t('platform.legalQueue')}</h2>
        {(queue.data as QueueRow[]).length === 0 && <p className="text-app text-muted-strong">{t('platform.none')}</p>}
        <ul className="flex flex-col gap-3">
          {(queue.data as QueueRow[]).map((q) => {
            const candidates = approved.filter((p) => p.country_id === q.country_id);
            return (
              <li key={q.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
                <p className="text-app font-semibold text-navy-900">
                  {q.subject}{' '}
                  <span className="font-normal text-muted-strong">
                    · {q.organization_name} · {t(`legal.priority.${q.priority}` as 'legal.priority.normal')}
                  </span>
                </p>
                {candidates.length === 0 ? (
                  <p className="text-caption text-muted-strong">{t('platform.noExpert')}</p>
                ) : (
                  <SimpleForm
                    action={assignLegalRequestAction}
                    fields={{ requestId: q.id }}
                    submit={q.professional_id ? t('platform.reassign') : t('platform.assign')}
                    className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
                    variant="dark"
                  >
                    <SelectField
                      id={`ex-${q.id}`}
                      name="professionalId"
                      label={t('legal.expert')}
                      defaultValue={q.professional_id ?? undefined}
                    >
                      {candidates.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name}
                          {p.specialty ? ` · ${p.specialty}` : ''}
                        </option>
                      ))}
                    </SelectField>
                  </SimpleForm>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="flex flex-col gap-4 rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">{t('platform.experts')}</h2>
        {experts.length === 0 && <p className="text-app text-muted-strong">{t('platform.none')}</p>}
        <ul className="flex flex-col gap-2">
          {experts.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
            >
              <span className="text-navy-900">
                {p.full_name}{' '}
                <span className="text-muted-strong">
                  · {t(`platform.expertStatus.${p.status}` as 'platform.expertStatus.pending')}
                </span>
              </span>
              <ActionForm
                action={setProfessionalStatusAction}
                fields={{ professionalId: p.id, status: p.status === 'approved' ? 'suspended' : 'approved' }}
                label={p.status === 'approved' ? t('platform.suspend') : t('platform.approve')}
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex flex-col gap-4 rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">{t('platform.pack')}</h2>
        <p className="text-app text-muted-strong">{t('platform.packHint')}</p>
        <ul className="flex flex-col gap-2">
          {(content.data as ContentRow[]).map((c) => (
            <li
              key={`${c.kind}-${c.id}`}
              className="flex flex-col gap-2 rounded-xl border border-line p-3 text-app sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-navy-900">
                {c.title}{' '}
                <span className="text-muted-strong">
                  · {t(`platform.kind.${c.kind}`)} · {t(`platform.contentStatus.${c.status}`)}
                </span>
              </span>
              <div className="flex flex-wrap gap-2">
                {CONTENT_STATUSES.filter((s) => s !== c.status).map((s) => (
                  <ActionForm
                    key={s}
                    action={setLegalContentStatusAction}
                    fields={{ contentId: c.id, kind: c.kind, status: s }}
                    label={t(`platform.to.${s}`)}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
