import writeXlsxFile from 'write-excel-file/node';
import { t } from '@sc/shared';
import { audit } from '@/lib/forms';
import { annualReport, loadSeasons } from '@/lib/finances/periods';
import { getOrgContext } from '@/lib/org/context';

/** M06-08: the annual report as an Excel file (amounts as numbers). finance.read, audited. */
export async function GET(request: Request, { params }: RouteContext<'/app/[orgId]/finance/report/export'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('finance.read')) return new Response(null, { status: 403 });
  const { season } = await loadSeasons(supabase, org.id, new URL(request.url).searchParams.get('season'));
  if (!season) return new Response(null, { status: 404 });
  const r = await annualReport(supabase, org.id, season);
  await audit(supabase, 'finance.report_export', org.id);

  const text = (value: string) => ({ value, type: String });
  const num = (value: number) => ({ value, type: Number });
  const bold = (value: string) => ({ value, type: String, fontWeight: 'bold' as const });
  const rows = [
    [bold(`${t('report.title')} · ${org.name} · ${season.label}`)],
    [],
    [bold(t('direction.income')), bold(org.currency_code)],
    ...r.lines.filter((l) => l.direction === 'income').map((l) => [text(l.label), num(l.total)]),
    [bold(t('budget.total')), num(r.income)],
    [],
    [bold(t('direction.expense')), bold(org.currency_code)],
    ...r.lines.filter((l) => l.direction === 'expense').map((l) => [text(l.label), num(l.total)]),
    [bold(t('budget.total')), num(r.expense)],
    [],
    [bold(t('report.result')), num(r.income - r.expense)],
    [text(t('report.feesCollected')), num(r.feesCollected)],
    [text(t('report.feesOutstanding')), num(r.feesOutstanding)],
    [],
    [bold(t('report.accounts'))],
    ...r.accounts.map((a) => [text(a.name), num(a.balance)]),
  ];
  const buffer = await writeXlsxFile(rows, { columns: [{ width: 40 }, { width: 18 }] }).toBuffer();
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="rapport-financier-${season.label.replace(/[^\w-]/g, '_')}.xlsx"`,
    },
  });
}
