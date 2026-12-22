import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BILLING_CYCLES, formatMoney, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { requestPlanChangeAction } from '@/lib/billing/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('plan.title') };

interface Plan {
  id: string;
  code: string;
  price_monthly: number | null;
  price_yearly: number | null;
  currency_code: string | null;
  plan_features: { feature_key: string; limit_value: number | null }[];
}
interface Usage {
  members: number;
  members_max: number | null;
  storage_mb: number;
  storage_max_mb: number | null;
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M12: current plan, usage against its limits, available plans and invoices. Organization admins only. */
export default async function SubscriptionPage({ params }: PageProps<'/app/[orgId]/settings/subscription'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('organization.write')) notFound();
  const [sub, plans, usage, invoices] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('plan_id, status, billing_cycle, starts_at, renews_at')
      .eq('organization_id', org.id)
      .neq('status', 'canceled')
      .maybeSingle(),
    supabase
      .from('plans')
      .select('id, code, price_monthly, price_yearly, currency_code, plan_features(feature_key, limit_value)')
      .order('sort_order')
      .returns<Plan[]>(),
    supabase.rpc('org_usage', { p_org: org.id }),
    supabase
      .from('platform_invoices')
      .select('id, number, amount, currency_code, issued_on, due_on, status')
      .eq('organization_id', org.id)
      .order('issued_on', { ascending: false })
      .limit(24),
  ]);
  if (sub.error || plans.error || usage.error || invoices.error) throw new Error('plan.load_failed');
  const u = usage.data as Usage;
  const current = plans.data.find((p) => p.id === sub.data?.plan_id);
  const price = (v: number | null, cur: string | null) =>
    v === null || !cur ? t('plan.priceTbd') : formatMoney(v, cur, org.locale);
  const quota = (used: number, max: number | null, unit: string) =>
    `${used}${unit} / ${max === null ? t('plan.unlimited') : `${max}${unit}`}`;
  const limitOf = (p: Plan, key: string) => p.plan_features.find((f) => f.feature_key === key)?.limit_value ?? null;

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="rounded-2xl p-6 sm:p-10">
        <Link
          href={`/app/${org.id}/settings`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('settings.title')}
        </Link>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('plan.title')}</h1>
        <p className="mt-2 text-app text-muted-strong">
          {current ? t(`plan.${current.code}` as 'plan.decouverte') : '—'}
          {sub.data &&
            ` · ${t(`plan.cycle.${sub.data.billing_cycle}` as 'plan.cycle.monthly')} · ${t('plan.since')} ${dmy(sub.data.starts_at)}`}
        </p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-navy-100 p-4">
            <dt className="text-caption text-navy-900">{t('plan.membersUsed')}</dt>
            <dd className="mt-1 font-heading text-h3 font-bold text-navy-900 tabular-nums">
              {quota(u.members, u.members_max, '')}
            </dd>
          </div>
          <div className="rounded-xl bg-navy-100 p-4">
            <dt className="text-caption text-navy-900">{t('plan.storageUsed')}</dt>
            <dd className="mt-1 font-heading text-h3 font-bold text-navy-900 tabular-nums">
              {quota(u.storage_mb, u.storage_max_mb, ' Mo')}
            </dd>
          </div>
        </dl>
      </Card>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t('plan.available')}>
        {plans.data.map((p) => (
          <li key={p.id}>
            <Card
              className={`flex h-full flex-col gap-2 rounded-2xl ${p.id === current?.id ? 'border-2 border-navy-900' : ''}`}
            >
              <h2 className="text-h3 font-bold text-navy-900">{t(`plan.${p.code}` as 'plan.decouverte')}</h2>
              <p className="text-app text-ink">
                {price(p.price_monthly, p.currency_code)}{' '}
                <span className="text-muted-strong">{t('plan.perMonth')}</span>
              </p>
              <p className="text-caption text-muted-strong">
                {t('plan.membersMax')} : {limitOf(p, 'members.max') ?? t('plan.unlimited')}
              </p>
              {p.id === current?.id ? (
                <p className="text-caption font-bold text-navy-900">{t('plan.current')}</p>
              ) : (
                p.price_monthly !== null && (
                  <SimpleForm
                    action={requestPlanChangeAction}
                    fields={{ organizationId: org.id, planId: p.id }}
                    submit={t('plan.choose')}
                    className="mt-auto grid gap-2"
                    variant="dark"
                  >
                    <SelectField id={`cy-${p.id}`} name="cycle" label={t('plan.cycle')}>
                      {BILLING_CYCLES.map((c) => (
                        <option key={c} value={c}>
                          {t(`plan.cycle.${c}`)}
                        </option>
                      ))}
                    </SelectField>
                  </SimpleForm>
                )
              )}
            </Card>
          </li>
        ))}
      </ul>

      <Card className="rounded-2xl">
        <h2 className="mb-3 text-h3 font-bold text-navy-900">{t('plan.invoices')}</h2>
        {invoices.data.some((i) => i.status === 'open') && (
          <p role="status" className="mb-3 rounded-xl bg-orange-100 p-3 text-app text-navy-900">
            {t('plan.payPending')}
          </p>
        )}
        {invoices.data.length === 0 ? (
          <p className="text-app text-muted-strong">{t('plan.noInvoice')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {invoices.data.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap justify-between gap-2 rounded-xl border border-line p-3 text-app"
              >
                <span className="font-semibold text-navy-900 tabular-nums">{i.number}</span>
                <span className="text-muted-strong">{dmy(i.issued_on)}</span>
                <span className="tabular-nums">{formatMoney(Number(i.amount), i.currency_code, org.locale)}</span>
                <span className="font-semibold">{t(`plan.invoice.${i.status}` as 'plan.invoice.open')}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
