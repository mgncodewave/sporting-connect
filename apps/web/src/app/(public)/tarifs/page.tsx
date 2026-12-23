import type { Metadata } from 'next';
import Link from 'next/link';
import { formatMoney, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { linkButton } from '@/components/site/link-button';
import { PageHero } from '@/components/site/page-hero';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/tarifs', t('site.nav.pricing'), t('site.pricing.lead'));

interface PlanRow {
  code: string;
  price_monthly: number | null;
  price_yearly: number | null;
  currency_code: string | null;
  members_max: number | null;
}

/** Prices come from the back-office; a plan without a price says so instead of inventing one. */
export default async function PricingPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('list_public_plans');
  if (error) throw new Error('site.plans_load_failed');
  const plans = data as PlanRow[]; // untyped client: rows of list_public_plans
  const money = (n: number, c: string | null) => (c ? formatMoney(n, c, 'fr') : String(n));

  return (
    <div className="sc-stagger flex flex-col gap-8">
      <PageHero title={t('site.pricing.title')} lead={t('site.pricing.lead')} />
      <ul className="sc-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p, i) => (
          <li key={p.code}>
            <Card
              className={`flex h-full flex-col gap-5 rounded-2xl ${i === plans.length - 1 ? 'bg-navy-900 text-surface' : ''}`}
            >
              <div className="flex flex-col gap-2">
                <h2 className="font-heading text-h2 font-bold">{t(`plan.${p.code}`)}</h2>
                <p className={`text-app ${i === plans.length - 1 ? 'text-navy-100' : 'text-muted-strong'}`}>
                  {t(`site.plan.${p.code}`)}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                {p.price_monthly === null ? (
                  <p className="font-heading text-h3 font-semibold">{t('site.pricing.soon')}</p>
                ) : (
                  <p className="font-heading text-h1 font-extrabold">
                    {money(p.price_monthly, p.currency_code)}{' '}
                    <span className="text-app font-normal">{t('site.pricing.perMonth')}</span>
                  </p>
                )}
                {p.price_yearly !== null && (
                  <p className="text-caption">
                    {t('site.pricing.perYear').replace('{amount}', money(p.price_yearly, p.currency_code))}
                  </p>
                )}
                {p.members_max !== null && (
                  <p className="text-caption">
                    {t('site.pricing.members').replace('{n}', p.members_max.toLocaleString('fr'))}
                  </p>
                )}
              </div>
              <Link
                href="/signup"
                className={linkButton(i === plans.length - 1 ? 'primary' : 'dark', 'mt-auto')}
                aria-label={`${t('site.pricing.choose')} ${t(`plan.${p.code}`)}`}
              >
                {t('site.pricing.choose')}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
      <Card className="flex flex-col items-center gap-4 rounded-2xl text-center sm:flex-row sm:text-left">
        <p className="flex-1 text-app text-muted-strong">{t('site.pricing.note')}</p>
        <Link href="/contact" className={linkButton('ghost')}>
          {t('site.nav.contact')}
        </Link>
      </Card>
    </div>
  );
}
