import type { Metadata } from 'next';
import Link from 'next/link';
import { feeStatus, formatMoney, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createFeePlanAction, generateFeesAction } from '@/lib/finances/actions';
import { feeStatusClass } from '@/lib/finances/status';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('finance.fees') };

const FILTERS = ['all', 'pending', 'partial', 'overdue', 'paid'] as const;
const PAGE = 50;

interface Fee {
  id: string;
  amount_due: number;
  amount_paid: number;
  status: 'pending' | 'partial' | 'paid' | 'cancelled';
  due_date: string;
  members: { first_name: string; last_name: string; member_number: string } | null;
  fee_plans: { name: string } | null;
}

/** M06-03 plans and fee calls, M06-04 payment follow-up. */
export default async function FeesPage({ params, searchParams }: PageProps<'/app/[orgId]/finance/fees'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());
  const filter = FILTERS.find((f) => f === sp.status) ?? 'all';
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const { data: season } = await supabase
    .from('seasons')
    .select('id, label')
    .eq('organization_id', org.id)
    .eq('is_current', true)
    .maybeSingle();

  let q = supabase
    .from('member_fees')
    .select(
      'id, amount_due, amount_paid, status, due_date, members(first_name, last_name, member_number), fee_plans!inner(name, season_id)',
      {
        count: 'exact',
      },
    )
    .eq('organization_id', org.id);
  if (season) q = q.eq('fee_plans.season_id', season.id);
  if (filter === 'overdue') q = q.in('status', ['pending', 'partial']).lt('due_date', today);
  else if (filter !== 'all') q = q.eq('status', filter);

  const [plans, teams, fees] = await Promise.all([
    season
      ? supabase
          .from('fee_plans')
          .select('id, name, amount, category, due_date, member_fees(count)')
          .eq('season_id', season.id)
          .order('name')
      : null,
    season ? supabase.from('teams').select('id, name').eq('season_id', season.id).order('name') : null,
    q
      .order('due_date')
      .order('id')
      .range((page - 1) * PAGE, page * PAGE - 1)
      .overrideTypes<Fee[], { merge: false }>(),
  ]);
  if (plans?.error || fees.error) throw new Error('fees.load_failed');

  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const dmy = (iso: string) => iso.split('-').reverse().join('/');
  const canWrite = can('finance.write');
  const base = `/app/${org.id}/finance/fees`;
  const pages = Math.ceil((fees.count ?? 0) / PAGE);

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl">
        <h1 className="text-h2 font-bold text-navy-900">
          {t('finance.fees')} {season && <span className="font-normal text-muted-strong">· {season.label}</span>}
        </h1>
        <nav aria-label={t('fee.status')} className="my-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={f === 'all' ? base : `${base}?status=${f}`}
              aria-current={f === filter ? 'page' : undefined}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-app aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
            >
              {f === 'all' ? t('fee.all') : t(`feeStatus.${f}`)}
            </Link>
          ))}
        </nav>
        {!season ? (
          <p className="text-app text-muted-strong">{t('season.none')}</p>
        ) : fees.data.length === 0 ? (
          <p className="text-app text-muted-strong">{t('fee.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {fees.data.map((f) => {
              const s = feeStatus(f.status, f.due_date, today);
              return (
                <li key={f.id}>
                  <Link
                    href={`${base}/${f.id}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app hover:bg-canvas"
                  >
                    <span>
                      <span className="font-semibold text-navy-900">
                        {f.members?.last_name} {f.members?.first_name}
                      </span>
                      <span className="block text-caption text-muted-strong">
                        {f.fee_plans?.name} · {dmy(f.due_date)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums text-navy-900">
                        {money(Number(f.amount_paid))} / {money(Number(f.amount_due))}
                      </span>
                      <span className={`rounded-full px-3 py-1 text-caption font-semibold ${feeStatusClass[s]}`}>
                        {t(`feeStatus.${s}`)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav className="mt-4 flex gap-2" aria-label="Pagination">
            {page > 1 && (
              <Link
                href={`${base}?status=${filter}&page=${page - 1}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5"
              >
                ←
              </Link>
            )}
            {page < pages && (
              <Link
                href={`${base}?status=${filter}&page=${page + 1}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5"
              >
                →
              </Link>
            )}
          </nav>
        )}
      </Card>

      {season && (
        <div className="flex flex-col gap-6">
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('finance.fees')}</h2>
            {!plans?.data.length && <p className="text-app text-muted-strong">{t('feePlan.empty')}</p>}
            <ul className="flex flex-col gap-3">
              {(plans?.data ?? []).map((p) => (
                <li key={p.id} className="rounded-xl border border-line p-3 text-app">
                  <p className="font-semibold text-navy-900">{p.name}</p>
                  <p className="text-caption text-muted-strong">
                    {money(Number(p.amount))}
                    {p.due_date && ` · ${dmy(p.due_date)}`} · {p.member_fees[0]?.count ?? 0} {t('feePlan.generated')}
                  </p>
                  {canWrite && (
                    <div className="mt-2">
                      <ActionForm
                        action={generateFeesAction}
                        fields={{ organizationId: org.id, feePlanId: p.id }}
                        label={t('feePlan.generate')}
                        variant="dark"
                      >
                        <SelectField id={`gen-${p.id}`} name="teamId" label={t('event.team')} defaultValue="">
                          <option value="">{t('feePlan.forAll')}</option>
                          {(teams?.data ?? []).map((tm) => (
                            <option key={tm.id} value={tm.id}>
                              {tm.name}
                            </option>
                          ))}
                        </SelectField>
                      </ActionForm>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
          {canWrite && (
            <Card className="rounded-2xl">
              <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('feePlan.new')}</h2>
              <SimpleForm
                action={createFeePlanAction}
                fields={{ organizationId: org.id, seasonId: season.id }}
                submit={t('feePlan.create')}
                className="grid gap-4"
              >
                <TextField
                  id="fp-name"
                  name="name"
                  required
                  label={t('feePlan.name')}
                  placeholder="Cotisation annuelle"
                />
                <TextField
                  id="fp-amount"
                  name="amount"
                  inputMode="decimal"
                  required
                  label={`${t('feePlan.amount')} (${org.currency_code})`}
                />
                <TextField id="fp-cat" name="category" label={t('feePlan.category')} />
                <TextField id="fp-due" name="dueDate" type="date" label={t('feePlan.dueDate')} />
              </SimpleForm>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
