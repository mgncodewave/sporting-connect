import type { Metadata } from 'next';
import { ACCOUNT_TYPES, formatMoney, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createAccountAction } from '@/lib/finances/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('finance.title') };

/** M06-07: cash position, current season income/expenses, fees left to collect. */
export default async function FinancePage({ params }: PageProps<'/app/[orgId]/finance'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());

  const { data: season } = await supabase
    .from('seasons')
    .select('id, label')
    .eq('organization_id', org.id)
    .eq('is_current', true)
    .maybeSingle();
  const [balances, txs, fees] = await Promise.all([
    supabase
      .from('account_balances')
      .select('id, name, type, balance, is_active')
      .eq('organization_id', org.id)
      .order('name'),
    season
      ? supabase
          .from('transactions')
          .select('direction, amount')
          .eq('organization_id', org.id)
          .eq('season_id', season.id)
          .limit(10000)
      : null,
    supabase
      .from('member_fees')
      .select('amount_due, amount_paid, due_date')
      .eq('organization_id', org.id)
      .in('status', ['pending', 'partial'])
      .limit(10000),
  ]);
  if (balances.error || txs?.error || fees.error) throw new Error('finance.load_failed');

  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const total = balances.data.reduce((s, a) => s + Number(a.balance), 0);
  const sum = (d: string) =>
    (txs?.data ?? []).filter((x) => x.direction === d).reduce((s, x) => s + Number(x.amount), 0);
  const unpaid = fees.data.reduce((s, f) => s + Number(f.amount_due) - Number(f.amount_paid), 0);
  const overdue = fees.data.filter((f) => f.due_date < today).length;

  const stat = (label: string, value: string, sub?: string) => (
    <Card className="rounded-2xl">
      <p className="text-caption text-muted-strong">{label}</p>
      <p className="mt-2 font-heading text-h2 font-bold text-navy-900 tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-caption text-muted-strong">{sub}</p>}
    </Card>
  );

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stat(t('finance.totalBalance'), money(total))}
        {stat(
          t('finance.income'),
          money(sum('income')),
          season ? `${t('finance.seasonTotals')} · ${season.label}` : undefined,
        )}
        {stat(
          t('finance.expense'),
          money(sum('expense')),
          season ? `${t('finance.seasonTotals')} · ${season.label}` : undefined,
        )}
        {stat(t('finance.unpaid'), money(unpaid), overdue ? `${overdue} ${t('finance.overdueCount')}` : undefined)}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('finance.accounts')}</h2>
          {balances.data.length === 0 ? (
            <p className="text-app text-muted-strong">{t('finance.noAccount')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {balances.data.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-4"
                >
                  <span>
                    <span className="font-semibold text-navy-900">{a.name}</span>
                    <span className="block text-caption text-muted-strong">{t(`accountType.${a.type}`)}</span>
                  </span>
                  <span className="font-heading text-h3 font-bold text-navy-900 tabular-nums">
                    {money(Number(a.balance))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {can('finance.write') && (
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('account.create')}</h2>
            <SimpleForm
              action={createAccountAction}
              fields={{ organizationId: org.id }}
              submit={t('account.create')}
              className="grid gap-4"
            >
              <TextField id="a-name" name="name" required label={t('account.name')} />
              <SelectField id="a-type" name="type" label={t('account.type')}>
                {ACCOUNT_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`accountType.${v}`)}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="a-open"
                name="openingBalance"
                inputMode="decimal"
                defaultValue="0"
                label={`${t('account.openingBalance')} (${org.currency_code})`}
              />
            </SimpleForm>
          </Card>
        )}
      </div>
    </div>
  );
}
