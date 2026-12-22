import type { Metadata } from 'next';
import { budgetVariance, DIRECTIONS, formatMoney, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SeasonPicker } from '@/components/season-picker';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import {
  approveBudgetAction,
  createBudgetAction,
  deleteBudgetLineAction,
  saveBudgetLineAction,
} from '@/lib/finances/actions';
import { categoryLabel, financeSummary, loadSeasons } from '@/lib/finances/periods';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('budget.title') };

interface Category {
  id: string;
  code: string | null;
  name: string | null;
  direction: 'income' | 'expense';
}

/** M06-06: planned vs actual per category for a season, with the variance. */
export default async function BudgetPage({ params, searchParams }: PageProps<'/app/[orgId]/finance/budget'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  const { seasons, season } = await loadSeasons(supabase, org.id, (await searchParams).season);
  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const writable = can('finance.write');

  if (!season) {
    return (
      <Card className="rounded-2xl">
        <h1 className="font-heading text-h2 font-bold text-navy-900">{t('budget.title')}</h1>
        <p className="mt-2 text-app text-muted-strong">{t('budget.noSeason')}</p>
      </Card>
    );
  }

  const [budgetRes, categoriesRes, actuals] = await Promise.all([
    supabase
      .from('budgets')
      .select('id, name, status, approved_at, budget_lines(id, category_id, planned_amount)')
      .eq('organization_id', org.id)
      .eq('season_id', season.id)
      .maybeSingle(),
    supabase
      .from('transaction_categories')
      .select('id, code, name, direction')
      .order('direction')
      .order('code')
      .returns<Category[]>(),
    financeSummary(supabase, org.id, season.starts_on, season.ends_on),
  ]);
  if (budgetRes.error || categoriesRes.error) throw new Error('budget.load_failed');
  const budget = budgetRes.data;
  const categories = new Map(categoriesRes.data.map((c) => [c.id, c]));
  const actual = new Map(actuals.map((a) => [a.category_id, a.total]));
  const lines = budget?.budget_lines ?? [];
  const ids = [...new Set([...lines.map((l) => l.category_id), ...actuals.map((a) => a.category_id)])];
  const rows = ids
    .map((id) => {
      const c = categories.get(id);
      const line = lines.find((l) => l.category_id === id);
      return {
        categoryId: id,
        lineId: line?.id,
        label: categoryLabel(c ?? null),
        direction: c?.direction ?? 'expense',
        planned: Number(line?.planned_amount ?? 0),
        actual: actual.get(id) ?? 0,
      };
    })
    .sort((a, b) => a.direction.localeCompare(b.direction) || b.planned - a.planned);
  const total = (d: string, k: 'planned' | 'actual') =>
    rows.filter((r) => r.direction === d).reduce((s, r) => s + r[k], 0);
  const draft = budget?.status === 'draft';

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="flex flex-wrap items-end justify-between gap-4 rounded-2xl">
        <div>
          <h1 className="font-heading text-h2 font-bold text-navy-900">{budget?.name ?? t('budget.title')}</h1>
          <p className="mt-1 text-app text-muted-strong">
            {season.label}
            {budget && ` · ${t(`budget.status.${budget.status}`)}`}
          </p>
        </div>
        <SeasonPicker seasons={seasons} current={season.id} />
      </Card>

      {!budget && writable && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('budget.create')}</h2>
          <SimpleForm
            action={createBudgetAction}
            fields={{ organizationId: org.id, seasonId: season.id }}
            submit={t('budget.create')}
            className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:max-w-md"
          >
            <TextField
              id="b-name"
              name="name"
              required
              maxLength={80}
              defaultValue={`${t('budget.title')} ${season.label}`}
              label={t('budget.name')}
            />
          </SimpleForm>
        </Card>
      )}
      {!budget && !writable && <p className="text-app text-muted-strong">{t('budget.none')}</p>}

      {(budget || rows.length > 0) && (
        <Card className="overflow-x-auto rounded-2xl">
          <table className="w-full min-w-xl text-left text-app">
            <caption className="sr-only">{t('budget.title')}</caption>
            <thead className="text-caption text-muted-strong">
              <tr>
                <th scope="col" className="py-2 pr-3 font-semibold">
                  {t('tx.category')}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  {t('budget.planned')}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  {t('budget.actual')}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  {t('budget.variance')}
                </th>
                {draft && writable && (
                  <th scope="col" className="sr-only">
                    {t('budget.actions')}
                  </th>
                )}
              </tr>
            </thead>
            {DIRECTIONS.map((d) => (
              <tbody key={d} className="border-t border-line">
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={5}
                    className="pt-4 pb-2 text-caption font-bold tracking-wide text-navy-900 uppercase"
                  >
                    {t(`direction.${d}`)}
                  </th>
                </tr>
                {rows
                  .filter((r) => r.direction === d)
                  .map((r) => {
                    const v = budgetVariance(r);
                    return (
                      <tr key={r.categoryId} className="border-t border-line">
                        <th scope="row" className="py-2 pr-3 font-medium text-ink">
                          {r.label}
                        </th>
                        <td className="py-2 pr-3 text-right tabular-nums">{money(r.planned)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{money(r.actual)}</td>
                        <td
                          className={`py-2 pr-3 text-right font-semibold tabular-nums ${v < 0 ? 'text-error-strong' : 'text-success-strong'}`}
                        >
                          {v > 0 ? '+' : v < 0 ? '−' : ''}
                          {money(Math.abs(v))}
                          <span className="sr-only"> {v < 0 ? t('budget.worse') : t('budget.better')}</span>
                        </td>
                        {draft && writable && (
                          <td className="py-1">
                            {r.lineId && (
                              <ActionForm
                                action={deleteBudgetLineAction}
                                fields={{ organizationId: org.id, lineId: r.lineId }}
                                label={t('budget.removeLine')}
                              />
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                <tr className="border-t border-line-strong font-bold text-navy-900">
                  <th scope="row" className="py-2 pr-3">
                    {t('budget.total')}
                  </th>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(total(d, 'planned'))}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{money(total(d, 'actual'))}</td>
                  <td />
                </tr>
              </tbody>
            ))}
          </table>
          <p className="mt-4 text-app font-semibold text-navy-900">
            {t('budget.result')} : {t('budget.planned').toLowerCase()}{' '}
            {money(total('income', 'planned') - total('expense', 'planned'))} · {t('budget.actual').toLowerCase()}{' '}
            {money(total('income', 'actual') - total('expense', 'actual'))}
          </p>
        </Card>
      )}

      {budget && draft && writable && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('budget.addLine')}</h2>
            <SimpleForm
              action={saveBudgetLineAction}
              fields={{ organizationId: org.id, budgetId: budget.id }}
              submit={t('budget.saveLine')}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              <SelectField id="bl-cat" name="categoryId" label={t('tx.category')}>
                {DIRECTIONS.map((d) => (
                  <optgroup key={d} label={t(`direction.${d}`)}>
                    {categoriesRes.data
                      .filter((c) => c.direction === d)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {categoryLabel(c)}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </SelectField>
              <TextField
                id="bl-amount"
                name="plannedAmount"
                inputMode="decimal"
                required
                label={`${t('budget.planned')} (${org.currency_code})`}
              />
            </SimpleForm>
          </Card>
          <Card className="rounded-2xl">
            <h2 className="mb-2 text-h3 font-bold text-navy-900">{t('budget.approve')}</h2>
            <p className="mb-4 text-app text-muted-strong">{t('budget.approveHint')}</p>
            <ActionForm
              action={approveBudgetAction}
              fields={{ organizationId: org.id, budgetId: budget.id }}
              label={t('budget.approve')}
              variant="dark"
            />
          </Card>
        </div>
      )}
    </div>
  );
}
