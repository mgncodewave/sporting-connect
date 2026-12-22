import type { Metadata } from 'next';
import { BILLING_CYCLES, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { setPlanTermsAction, setSubscriptionAction } from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('platform.title') };

interface Plan {
  id: string;
  code: string;
  price_monthly: number | null;
  price_yearly: number | null;
  currency_code: string | null;
  plan_features: { feature_key: string; limit_value: number | null }[];
}
interface OrgRow {
  id: string;
  name: string;
  type: string;
  created_at: string;
  plan_code: string | null;
  members: number;
}

const limit = (p: Plan, key: string) => p.plan_features.find((f) => f.feature_key === key)?.limit_value ?? null;
const str = (v: number | null) => (v === null ? '' : String(v));

/** M12: plan terms (prices and limits, empty = not set yet) and each organization's plan. */
export default async function AdminPage({ searchParams }: PageProps<'/app/admin'>) {
  const raw = (await searchParams).q;
  const q = typeof raw === 'string' ? raw.slice(0, 80) : '';
  const supabase = await createSupabaseServerClient();
  const [plans, orgs] = await Promise.all([
    supabase
      .from('plans')
      .select('id, code, price_monthly, price_yearly, currency_code, plan_features(feature_key, limit_value)')
      .order('sort_order')
      .returns<Plan[]>(),
    supabase.rpc('admin_organizations', { p_search: q || undefined }),
  ]);
  if (plans.error || orgs.error) throw new Error('platform.load_failed');

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 lg:grid-cols-2" aria-label={t('platform.plans')}>
        {plans.data.map((p) => (
          <Card key={p.id} className="rounded-2xl">
            <h2 className="mb-1 text-h3 font-bold text-navy-900">{t(`plan.${p.code}` as 'plan.decouverte')}</h2>
            <p className="mb-4 text-caption text-muted-strong">{t('platform.emptyMeans')}</p>
            <SimpleForm
              action={setPlanTermsAction}
              fields={{ planId: p.id }}
              submit={t('platform.save')}
              variant="dark"
            >
              <TextField
                id={`pm-${p.id}`}
                name="priceMonthly"
                inputMode="numeric"
                defaultValue={str(p.price_monthly)}
                label={t('plan.priceMonthly')}
              />
              <TextField
                id={`py-${p.id}`}
                name="priceYearly"
                inputMode="numeric"
                defaultValue={str(p.price_yearly)}
                label={t('plan.priceYearly')}
              />
              <TextField
                id={`cu-${p.id}`}
                name="currency"
                maxLength={3}
                defaultValue={p.currency_code ?? ''}
                label={t('plan.currency')}
              />
              <TextField
                id={`mm-${p.id}`}
                name="membersMax"
                inputMode="numeric"
                defaultValue={str(limit(p, 'members.max'))}
                label={t('plan.membersMax')}
              />
              <TextField
                id={`sm-${p.id}`}
                name="storageMb"
                inputMode="numeric"
                defaultValue={str(limit(p, 'storage.mb'))}
                label={t('plan.storageMb')}
              />
            </SimpleForm>
          </Card>
        ))}
      </section>

      <Card className="flex flex-col gap-4 rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">{t('platform.orgs')}</h2>
        <form method="get" className="flex flex-wrap items-end gap-2">
          <TextField id="org-q" name="q" defaultValue={q} label={t('platform.search')} />
          <button
            type="submit"
            className="min-h-11 rounded-full border border-line bg-surface px-5 text-app font-semibold text-navy-900"
          >
            {t('season.show')}
          </button>
        </form>
        <ul className="flex flex-col gap-3">
          {(orgs.data as OrgRow[]).map((o) => (
            <li key={o.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
              <p className="text-app font-semibold text-navy-900">
                {o.name}{' '}
                <span className="font-normal text-muted-strong">
                  · {o.members} {t('platform.membersCount')} ·{' '}
                  {o.plan_code ? t(`plan.${o.plan_code}` as 'plan.decouverte') : '—'}
                </span>
              </p>
              <SimpleForm
                action={setSubscriptionAction}
                fields={{ organizationId: o.id }}
                submit={t('platform.changePlan')}
                className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                variant="ghost"
              >
                <SelectField id={`pl-${o.id}`} name="planId" label={t('platform.plan')}>
                  {plans.data.map((p) => (
                    <option key={p.id} value={p.id}>
                      {t(`plan.${p.code}` as 'plan.decouverte')}
                    </option>
                  ))}
                </SelectField>
                <SelectField id={`cy-${o.id}`} name="cycle" label={t('plan.cycle')}>
                  {BILLING_CYCLES.map((c) => (
                    <option key={c} value={c}>
                      {t(`plan.cycle.${c}`)}
                    </option>
                  ))}
                </SelectField>
              </SimpleForm>
            </li>
          ))}
          {orgs.data.length === 0 && <li className="text-app text-muted-strong">{t('platform.none')}</li>}
        </ul>
      </Card>
    </div>
  );
}
