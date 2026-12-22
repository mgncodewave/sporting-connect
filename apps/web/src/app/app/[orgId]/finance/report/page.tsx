import type { Metadata } from 'next';
import { DIRECTIONS, formatMoney, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { PrintButton } from '@/components/print-button';
import { SeasonPicker } from '@/components/season-picker';
import { annualReport, loadSeasons } from '@/lib/finances/periods';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('report.title') };

/** M06-08: annual financial report, printable as PDF and downloadable as Excel. */
export default async function ReportPage({ params, searchParams }: PageProps<'/app/[orgId]/finance/report'>) {
  const { orgId } = await params;
  const { supabase, org } = await getOrgContext(orgId);
  const { seasons, season } = await loadSeasons(supabase, org.id, (await searchParams).season);
  if (!season) {
    return (
      <Card className="rounded-2xl">
        <h1 className="font-heading text-h2 font-bold text-navy-900">{t('report.title')}</h1>
        <p className="mt-2 text-app text-muted-strong">{t('budget.noSeason')}</p>
      </Card>
    );
  }
  const r = await annualReport(supabase, org.id, season);
  const money = (v: number) => formatMoney(v, org.currency_code, org.locale);
  const dmy = (iso: string) => iso.split('-').reverse().join('/');
  const totals = { income: r.income, expense: r.expense };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <SeasonPicker seasons={seasons} current={season.id} />
        <div className="flex flex-wrap gap-2">
          <PrintButton label={t('report.print')} />
          <a
            href={`/app/${org.id}/finance/report/export?season=${season.id}`}
            className="inline-flex min-h-11 items-center rounded-full bg-navy-900 px-5 text-app font-semibold text-surface hover:bg-navy"
          >
            {t('report.excel')}
          </a>
        </div>
      </div>

      <Card className="rounded-2xl p-6 sm:p-10 print:border-0 print:shadow-none">
        <p className="text-caption text-muted-strong">{org.name}</p>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('report.title')}</h1>
        <p className="mt-1 text-app text-muted-strong">
          {season.label} · {dmy(season.starts_on)} – {dmy(season.ends_on)}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          {DIRECTIONS.map((d) => (
            <section key={d}>
              <h2 className="mb-3 text-h3 font-bold text-navy-900">{t(`direction.${d}`)}</h2>
              <table className="w-full text-app">
                <caption className="sr-only">{t(`direction.${d}`)}</caption>
                <tbody>
                  {r.lines
                    .filter((l) => l.direction === d)
                    .map((l) => (
                      <tr key={l.label} className="border-t border-line">
                        <th scope="row" className="py-2 text-left font-medium text-ink">
                          {l.label}
                        </th>
                        <td className="py-2 text-right tabular-nums">{money(l.total)}</td>
                      </tr>
                    ))}
                  <tr className="border-t border-line-strong font-bold text-navy-900">
                    <th scope="row" className="py-2 text-left">
                      {t('budget.total')}
                    </th>
                    <td className="py-2 text-right tabular-nums">{money(totals[d])}</td>
                  </tr>
                </tbody>
              </table>
            </section>
          ))}
        </div>

        <dl className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            [t('report.result'), money(r.income - r.expense)],
            [t('report.feesCollected'), money(r.feesCollected)],
            [t('report.feesOutstanding'), money(r.feesOutstanding)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-navy-100 p-4">
              <dt className="text-caption text-navy-900">{k}</dt>
              <dd className="mt-1 font-heading text-h3 font-bold text-navy-900 tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-8">
          <h2 className="mb-3 text-h3 font-bold text-navy-900">{t('report.accounts')}</h2>
          <table className="w-full text-app">
            <caption className="sr-only">{t('report.accounts')}</caption>
            <tbody>
              {r.accounts.map((a) => (
                <tr key={a.name} className="border-t border-line">
                  <th scope="row" className="py-2 text-left font-medium text-ink">
                    {a.name}
                  </th>
                  <td className="py-2 text-right tabular-nums">{money(a.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-caption text-muted-strong">{t('report.accountsHint')}</p>
        </section>
      </Card>
    </div>
  );
}
