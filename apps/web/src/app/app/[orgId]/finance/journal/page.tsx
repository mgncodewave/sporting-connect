import type { Metadata } from 'next';
import Link from 'next/link';
import { DIRECTIONS, formatMoney, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createTransactionAction, reverseTransactionAction } from '@/lib/finances/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('finance.journal') };

const PAGE = 50;

interface Tx {
  id: string;
  direction: string;
  amount: number;
  occurred_on: string;
  counterparty: string | null;
  description: string | null;
  reversal_of: string | null;
  financial_accounts: { name: string } | null;
  transaction_categories: { code: string | null; name: string | null } | null;
}

const categoryLabel = (c: { code: string | null; name: string | null } | null) =>
  c?.code ? t(`category.${c.code}`) : (c?.name ?? '');

/** M06-02: append-only journal, newest first. */
export default async function JournalPage({ params, searchParams }: PageProps<'/app/[orgId]/finance/journal'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const [txs, accounts, categories] = await Promise.all([
    supabase
      .from('transactions')
      .select(
        'id, direction, amount, occurred_on, counterparty, description, reversal_of, financial_accounts(name), transaction_categories(code, name)',
        { count: 'exact' },
      )
      .eq('organization_id', org.id)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range((page - 1) * PAGE, page * PAGE - 1)
      .overrideTypes<Tx[], { merge: false }>(),
    supabase
      .from('financial_accounts')
      .select('id, name')
      .eq('organization_id', org.id)
      .eq('is_active', true)
      .order('name'),
    supabase.from('transaction_categories').select('id, code, name, direction').order('direction').order('code'),
  ]);
  if (txs.error || accounts.error || categories.error) throw new Error('journal.load_failed');
  // Entries of this page that already have a reversal (each entry is reversed at most once).
  const { data: rev } = await supabase
    .from('transactions')
    .select('reversal_of')
    .in(
      'reversal_of',
      txs.data.map((x) => x.id),
    );
  const reversed = new Set((rev ?? []).map((r) => r.reversal_of));

  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const dmy = (iso: string) => iso.split('-').reverse().join('/');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());
  const canWrite = can('finance.write');
  const pages = Math.ceil((txs.count ?? 0) / PAGE);
  const base = `/app/${org.id}/finance/journal`;

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl">
        <h1 className="mb-1 text-h2 font-bold text-navy-900">{t('finance.journal')}</h1>
        <p className="mb-4 text-caption text-muted-strong">{t('tx.immutable')}</p>
        {txs.data.length === 0 ? (
          <p className="text-app text-muted-strong">{t('tx.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {txs.data.map((x) => (
              <li
                key={x.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3 text-app"
              >
                <span className="min-w-0">
                  <span className="font-semibold text-navy-900">
                    {x.reversal_of ? `${t('tx.reversal')} · ` : ''}
                    {x.description || categoryLabel(x.transaction_categories)}
                  </span>
                  <span className="block text-caption text-muted-strong">
                    {dmy(x.occurred_on)} · {x.financial_accounts?.name} · {categoryLabel(x.transaction_categories)}
                    {x.counterparty && ` · ${x.counterparty}`}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <span
                    className={`font-heading text-h3 font-bold tabular-nums ${x.direction === 'income' ? 'text-success-strong' : 'text-navy-900'}`}
                  >
                    {x.direction === 'income' ? '+' : '−'} {money(Number(x.amount))}
                  </span>
                  {reversed.has(x.id) ? (
                    <span className="rounded-full bg-canvas px-3 py-1 text-caption text-muted-strong">
                      {t('tx.reversed')}
                    </span>
                  ) : (
                    canWrite &&
                    !x.reversal_of && (
                      <ActionForm
                        action={reverseTransactionAction}
                        fields={{ organizationId: org.id, transactionId: x.id }}
                        label={t('tx.reverse')}
                      />
                    )
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="mt-4 flex gap-2" aria-label="Pagination">
            {page > 1 && (
              <Link
                href={`${base}?page=${page - 1}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-app"
              >
                ←
              </Link>
            )}
            {page < pages && (
              <Link
                href={`${base}?page=${page + 1}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-app"
              >
                →
              </Link>
            )}
          </nav>
        )}
      </Card>

      {canWrite && accounts.data.length > 0 && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('tx.new')}</h2>
          <SimpleForm
            action={createTransactionAction}
            fields={{ organizationId: org.id }}
            submit={t('tx.create')}
            className="grid gap-4"
          >
            <SelectField id="tx-dir" name="direction" label={t('tx.direction')} defaultValue="expense">
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {t(`direction.${d}`)}
                </option>
              ))}
            </SelectField>
            <SelectField id="tx-cat" name="categoryId" label={t('tx.category')}>
              {DIRECTIONS.map((d) => (
                <optgroup key={d} label={t(`direction.${d}`)}>
                  {categories.data
                    .filter((c) => c.direction === d)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </SelectField>
            <SelectField id="tx-acc" name="accountId" label={t('tx.account')}>
              {accounts.data.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </SelectField>
            <TextField
              id="tx-amount"
              name="amount"
              inputMode="decimal"
              required
              label={`${t('tx.amount')} (${org.currency_code})`}
            />
            <TextField id="tx-date" name="occurredOn" type="date" required defaultValue={today} label={t('tx.date')} />
            <TextField id="tx-cp" name="counterparty" label={t('tx.counterparty')} />
            <TextField id="tx-desc" name="description" label={t('tx.description')} />
          </SimpleForm>
        </Card>
      )}
    </div>
  );
}
