import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AGE_BANDS, formatMoney, MIN_GROUP_SIZE, t, type MessageKey } from '@sc/shared';
import { Card } from '@sc/ui';
import { BarList, type BarItem } from '@/components/dashboard/bar-list';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('nav.stats') };

interface Stats {
  active: number | null;
  breakdown: { dim: 'gender' | 'age' | 'type' | 'status'; key: string; n: number | null }[];
  licenses_valid: number | null;
  fees_due: number;
  fees_paid: number;
  attendance_rate: number | null;
  completeness_avg: number | null;
}

const LABEL: Record<Stats['breakdown'][number]['dim'], (key: string) => MessageKey> = {
  gender: (k) => (k === 'unknown' ? 'gender.none' : (`gender.${k}` as MessageKey)),
  age: (k) => `stats.age.${k}` as MessageKey,
  type: (k) => `memberType.${k}` as MessageKey,
  status: (k) => `memberStatus.${k}` as MessageKey,
};

/** M11-01: the organization's dashboard. Groups under the threshold are masked by the database (M11-05). */
export default async function StatsPage({ params }: PageProps<'/app/[orgId]/stats'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('stats.read')) notFound();
  const { data, error } = await supabase.rpc('org_stats', { p_org: org.id });
  if (error) throw new Error('stats.load_failed');
  const s = data as Stats;
  const money = (n: number) => formatMoney(n, org.currency_code, org.locale);
  const masked = (n: number | null) => (n === null ? t('stats.masked') : String(n));

  const dims = (['gender', 'age', 'type', 'status'] as const).map((dim) => {
    const rows = s.breakdown.filter((b) => b.dim === dim);
    const ordered = dim === 'age' ? AGE_BANDS.flatMap((k) => rows.filter((r) => r.key === k)) : rows;
    const items: BarItem[] = ordered.map((r) => ({ key: r.key, label: t(LABEL[dim](r.key)), n: r.n }));
    return { dim, items };
  });

  const tiles = [
    { label: t('stats.active'), value: masked(s.active) },
    { label: t('stats.licenses'), value: masked(s.licenses_valid) },
    {
      label: t('stats.attendance'),
      value: s.attendance_rate === null ? '—' : `${s.attendance_rate} %`,
      hint: t('stats.attendanceHint'),
    },
    { label: t('stats.feesPaid'), value: money(s.fees_paid), hint: t('stats.feesPaidHint') },
    { label: t('stats.feesDue'), value: money(s.fees_due) },
    {
      label: t('stats.completeness'),
      value: s.completeness_avg === null ? '—' : `${s.completeness_avg} %`,
      href: can('members.read') ? `/app/${org.id}/stats/quality` : undefined,
    },
  ];

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="rounded-2xl p-6 sm:p-10">
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('nav.stats')}</h1>
        <p className="mt-2 max-w-2xl text-app text-muted-strong">
          {t('stats.threshold').replace('{n}', String(MIN_GROUP_SIZE))}
        </p>
      </Card>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3" aria-label={t('kpi.title')}>
        {tiles.map((k) => (
          <li key={k.label}>
            <Card className="flex h-full flex-col justify-between gap-2">
              <span className="text-app font-semibold text-muted-strong">{k.label}</span>
              <span className="font-heading text-h2 font-bold break-words text-navy-900 tabular-nums">{k.value}</span>
              {k.hint && <span className="text-caption text-muted-strong">{k.hint}</span>}
              {k.href && (
                <Link
                  href={k.href}
                  className="inline-flex min-h-11 items-center text-app font-semibold text-link hover:underline"
                >
                  {t('stats.qualityLink')} →
                </Link>
              )}
            </Card>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        {dims.map(({ dim, items }) => (
          <Card key={dim} className="flex flex-col gap-4">
            <h2 className="font-heading text-h3 font-bold text-navy-900">{t(`stats.by.${dim}`)}</h2>
            {items.length === 0 ? (
              <p className="text-app text-muted-strong">{t('stats.empty')}</p>
            ) : (
              <BarList items={items} caption={t(`stats.by.${dim}`)} />
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
