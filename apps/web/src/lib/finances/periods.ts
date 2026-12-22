import 'server-only';
import { t, uuidSchema } from '@sc/shared';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export interface SeasonRow {
  id: string;
  label: string;
  starts_on: string;
  ends_on: string;
  is_current: boolean;
}

export const categoryLabel = (c: { code: string | null; name: string | null } | null) =>
  c?.code ? t(`category.${c.code}`) : (c?.name ?? '');

/** The organization's seasons and the one asked for (?season=), else the current one, else the latest. */
export async function loadSeasons(supabase: Supabase, orgId: string, requested: unknown) {
  const { data, error } = await supabase
    .from('seasons')
    .select('id, label, starts_on, ends_on, is_current')
    .eq('organization_id', orgId)
    .order('starts_on', { ascending: false })
    .returns<SeasonRow[]>();
  if (error) throw new Error('seasons.load_failed');
  const wanted = typeof requested === 'string' && uuidSchema.safeParse(requested).success ? requested : null;
  const season = data.find((s) => s.id === wanted) ?? data.find((s) => s.is_current) ?? data[0] ?? null;
  return { seasons: data, season };
}

export interface SummaryRow {
  category_id: string;
  category_code: string | null;
  category_name: string | null;
  direction: 'income' | 'expense';
  total: number;
}

/** Actuals per category over a period (reversals net out). RLS: finance.read. */
export async function financeSummary(supabase: Supabase, orgId: string, from: string, to: string) {
  const { data, error } = await supabase.rpc('finance_summary', { p_org: orgId, p_from: from, p_to: to });
  if (error) throw new Error('finance.summary_failed');
  return (data as SummaryRow[]).map((r) => ({ ...r, total: Number(r.total) }));
}

export interface AnnualReport {
  lines: { label: string; direction: 'income' | 'expense'; total: number }[];
  income: number;
  expense: number;
  feesCollected: number;
  feesOutstanding: number;
  accounts: { name: string; balance: number }[];
}

/** M06-08: the season's figures for the general assembly. Same data for the page and the Excel file. */
export async function annualReport(supabase: Supabase, orgId: string, season: SeasonRow): Promise<AnnualReport> {
  const [summary, payments, fees, accounts] = await Promise.all([
    financeSummary(supabase, orgId, season.starts_on, season.ends_on),
    supabase
      .from('payments')
      .select('amount')
      .eq('organization_id', orgId)
      .gte('paid_at', season.starts_on)
      .lt('paid_at', `${season.ends_on}T23:59:59.999Z`)
      .limit(20000),
    supabase
      .from('member_fees')
      .select('amount_due, amount_paid')
      .eq('organization_id', orgId)
      .in('status', ['pending', 'partial'])
      .gte('due_date', season.starts_on)
      .lte('due_date', season.ends_on)
      .limit(20000),
    supabase
      .from('account_balances')
      .select('name, balance')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .order('name'),
  ]);
  if (payments.error || fees.error || accounts.error) throw new Error('finance.report_failed');
  const lines = summary.map((r) => ({
    label: categoryLabel({ code: r.category_code, name: r.category_name }),
    direction: r.direction,
    total: r.total,
  }));
  const sum = (d: string) => lines.filter((l) => l.direction === d).reduce((s, l) => s + l.total, 0);
  return {
    lines,
    income: sum('income'),
    expense: sum('expense'),
    feesCollected: payments.data.reduce((s, p) => s + Number(p.amount), 0),
    feesOutstanding: fees.data.reduce((s, f) => s + Number(f.amount_due) - Number(f.amount_paid), 0),
    accounts: accounts.data.map((a) => ({ name: a.name as string, balance: Number(a.balance) })),
  };
}
