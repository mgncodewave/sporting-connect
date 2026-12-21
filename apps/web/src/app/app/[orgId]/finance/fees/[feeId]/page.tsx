import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PAYMENT_METHODS, convocationLink, feeStatus, formatMoney, t, uuidSchema } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { recordPaymentAction } from '@/lib/finances/actions';
import { feeStatusClass } from '@/lib/finances/status';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('payment.new') };

interface FeeRow {
  id: string;
  amount_due: number;
  amount_paid: number;
  status: 'pending' | 'partial' | 'paid' | 'cancelled';
  due_date: string;
  members: { first_name: string; last_name: string; member_number: string; phone: string | null } | null;
  fee_plans: { name: string; seasons: { label: string } | null } | null;
  payments: {
    id: string;
    amount: number;
    method: string;
    paid_at: string;
    receipt_number: string;
    provider_ref: string | null;
  }[];
}

export default async function FeePage({ params }: PageProps<'/app/[orgId]/finance/fees/[feeId]'>) {
  const { orgId, feeId } = await params;
  if (!uuidSchema.safeParse(feeId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);

  const [{ data: fee, error }, accounts] = await Promise.all([
    supabase
      .from('member_fees')
      .select(
        'id, amount_due, amount_paid, status, due_date, members(first_name, last_name, member_number, phone), fee_plans(name, seasons(label)), payments(id, amount, method, paid_at, receipt_number, provider_ref)',
      )
      .eq('id', feeId)
      .eq('organization_id', org.id)
      .maybeSingle<FeeRow>(),
    supabase
      .from('financial_accounts')
      .select('id, name, type')
      .eq('organization_id', org.id)
      .eq('is_active', true)
      .order('name'),
  ]);
  if (error) throw new Error('fee.load_failed');
  if (!fee) notFound();

  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());
  const remaining = Number(fee.amount_due) - Number(fee.amount_paid);
  const s = feeStatus(fee.status, fee.due_date, today);
  const name = `${fee.members?.first_name} ${fee.members?.last_name}`;
  const reminder = t('fee.reminder')
    .replace('{name}', name)
    .replace('{plan}', fee.fee_plans?.name ?? '')
    .replace('{amount}', money(remaining))
    .replace('{date}', dmy(fee.due_date));
  const payments = [...fee.payments].sort((a, b) => a.receipt_number.localeCompare(b.receipt_number));

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <Link
          href={`/app/${org.id}/finance/fees`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('fee.back')}
        </Link>
        <p className="text-caption text-muted-strong">
          {fee.fee_plans?.name} · {fee.fee_plans?.seasons?.label} · {fee.members?.member_number}
        </p>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{name}</h1>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            [t('fee.due'), money(Number(fee.amount_due))],
            [t('fee.paid'), money(Number(fee.amount_paid))],
            [t('fee.remaining'), money(remaining)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line p-4">
              <p className="text-caption text-muted-strong">{label}</p>
              <p className="font-heading text-h3 font-bold text-navy-900 tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 flex flex-wrap items-center gap-3 text-app">
          <span className={`rounded-full px-3 py-1 text-caption font-semibold ${feeStatusClass[s]}`}>
            {t(`feeStatus.${s}`)}
          </span>
          <span className="text-muted-strong">
            {t('feePlan.dueDate')} : {dmy(fee.due_date)}
          </span>
          {remaining > 0 && can('finance.write') && (
            <a
              href={convocationLink(reminder)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 font-semibold text-navy-900"
            >
              {t('fee.remind')}
            </a>
          )}
        </p>

        <h2 className="mt-8 text-h3 font-bold text-navy-900">{t('fee.payments')}</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-app text-muted-strong">{t('fee.noPayment')}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {payments.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
              >
                <span>
                  <span className="font-semibold text-navy-900 tabular-nums">{money(Number(p.amount))}</span>
                  <span className="block text-caption text-muted-strong">
                    {dmy(p.paid_at)} · {t(`paymentMethod.${p.method}`)}
                    {p.provider_ref && ` · ${p.provider_ref}`}
                  </span>
                </span>
                <a
                  href={`/app/${org.id}/finance/receipts/${p.id}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 font-semibold text-navy-900"
                >
                  {t('payment.receipt')} {p.receipt_number} (PDF)
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {can('finance.write') && remaining > 0 && fee.status !== 'cancelled' && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('payment.new')}</h2>
          {accounts.data?.length ? (
            <SimpleForm
              action={recordPaymentAction}
              fields={{ organizationId: org.id, memberFeeId: fee.id }}
              submit={t('payment.create')}
              className="grid gap-4"
            >
              <TextField
                id="p-amount"
                name="amount"
                inputMode="decimal"
                required
                defaultValue={String(remaining)}
                label={`${t('tx.amount')} (${org.currency_code})`}
              />
              <SelectField id="p-method" name="method" label={t('payment.method')}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t(`paymentMethod.${m}`)}
                  </option>
                ))}
              </SelectField>
              <SelectField id="p-account" name="accountId" label={t('tx.account')}>
                {accounts.data.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="p-date"
                name="paidOn"
                type="date"
                required
                defaultValue={today}
                label={t('payment.date')}
              />
              <TextField id="p-ref" name="providerRef" label={t('payment.ref')} hint={t('payment.refHint')} />
            </SimpleForm>
          ) : (
            <p className="text-app text-muted-strong">{t('finance.noAccount')}</p>
          )}
        </Card>
      )}
    </div>
  );
}
