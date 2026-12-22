import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { completeComplianceAction, setComplianceDueAction } from '@/lib/legal/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.compliance') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

interface Item {
  id: string;
  status: 'todo' | 'done' | 'not_applicable';
  due_on: string | null;
  completed_on: string | null;
  proof_document_id: string | null;
  compliance_requirements: { title: string; description: string; frequency: string; legal_reference: string | null };
}

/** M09-03: the pack's obligations for this organization type, with deadlines and proof. */
export default async function CompliancePage({ params }: PageProps<'/app/[orgId]/legal/compliance'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  // Idempotent: adds obligations published since the last visit.
  const sync = await supabase.rpc('sync_compliance', { p_org: org.id });
  if (sync.error) throw new Error('legal.load_failed');
  const canWrite = can('legal.write');
  const [items, docs] = await Promise.all([
    supabase
      .from('organization_compliance')
      .select(
        'id, status, due_on, completed_on, proof_document_id, compliance_requirements(title, description, frequency, legal_reference)',
      )
      .eq('organization_id', org.id)
      .order('due_on', { ascending: true, nullsFirst: false })
      .limit(200)
      .returns<Item[]>(),
    canWrite
      ? supabase.from('documents').select('id, title').eq('organization_id', org.id).order('title').limit(200)
      : Promise.resolve({ data: [] as { id: string; title: string }[], error: null }),
  ]);
  if (items.error || docs.error) throw new Error('legal.load_failed');
  const docTitle = new Map((docs.data ?? []).map((d) => [d.id, d.title]));
  const todo = (items.data ?? []).filter((i) => i.status === 'todo');
  const history = (items.data ?? []).filter((i) => i.status !== 'todo');

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="rounded-2xl p-8">
        <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {t('legal.compliance')}
        </h1>
        {todo.length === 0 ? (
          <p className="mt-6 text-app text-muted-strong">{t('legal.complianceEmpty')}</p>
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {todo.map((i) => {
              const r = i.compliance_requirements;
              return (
                <li key={i.id} className="flex flex-col gap-3 rounded-xl border border-line p-4 text-app">
                  <div>
                    <p className="font-semibold text-navy-900">{r.title}</p>
                    <p className="text-ink">{r.description}</p>
                    <p className="text-caption text-muted-strong">
                      {t(r.frequency === 'yearly' ? 'legal.yearly' : 'legal.once')} · {t('legal.dueOn')} :{' '}
                      {i.due_on ? dmy(i.due_on) : t('legal.noDue')}
                      {r.legal_reference && ` · ${r.legal_reference}`}
                    </p>
                  </div>
                  {canWrite && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ActionForm
                        action={setComplianceDueAction}
                        fields={{ organizationId: org.id, itemId: i.id }}
                        label={t('legal.setDue')}
                      >
                        <TextField
                          id={`due-${i.id}`}
                          name="dueOn"
                          type="date"
                          required
                          defaultValue={i.due_on ?? ''}
                          label={`${t('legal.dueOn')} — ${r.title}`}
                        />
                      </ActionForm>
                      <ActionForm
                        action={completeComplianceAction}
                        fields={{ organizationId: org.id, itemId: i.id }}
                        label={t('legal.markDone')}
                        variant="dark"
                      >
                        <SelectField
                          id={`proof-${i.id}`}
                          name="proofDocumentId"
                          defaultValue=""
                          label={t('legal.proof')}
                        >
                          <option value="">{t('legal.noProof')}</option>
                          {(docs.data ?? []).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.title}
                            </option>
                          ))}
                        </SelectField>
                      </ActionForm>
                      <ActionForm
                        action={completeComplianceAction}
                        fields={{ organizationId: org.id, itemId: i.id, notApplicable: 'true' }}
                        label={t('legal.markNotApplicable')}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {history.length > 0 && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('legal.history')}</h2>
          <ul className="flex flex-col gap-2">
            {history.map((i) => (
              <li key={i.id} className="rounded-xl border border-line p-3 text-app">
                <span className="font-semibold text-navy-900">{i.compliance_requirements.title}</span>
                <span className="block text-caption text-muted-strong">
                  {i.status === 'done' && i.completed_on
                    ? `${t('legal.done')} ${dmy(i.completed_on)}`
                    : t('legal.notApplicable')}
                  {i.proof_document_id && ` · ${docTitle.get(i.proof_document_id) ?? t('legal.proof')}`}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
