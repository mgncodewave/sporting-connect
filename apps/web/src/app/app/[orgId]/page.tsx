import type { Metadata } from 'next';
import Link from 'next/link';
import { formatMoney, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { CountUp } from '@/components/count-up';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('nav.overview') };

interface Kpi {
  key: string;
  label: string;
  value: number | string;
  hint: string;
  href: string;
  alert?: boolean;
}

const count = (r: { count: number | null; error: unknown } | null) => (r && !r.error ? (r.count ?? 0) : null);

/** Overview: one figure per module the role can read, each linking to where to act. */
export default async function OrgOverviewPage({ params }: PageProps<'/app/[orgId]'>) {
  const { orgId } = await params;
  const { supabase, org, role, can } = await getOrgContext(orgId);
  const base = `/app/${org.id}`;
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString();
  const in30 = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  const q = (table: string) =>
    supabase.from(table).select('id', { count: 'exact', head: true }).eq('organization_id', org.id);

  const [disciplines, members, teams, events, unpaid, balances, pending, compliance, connections] = await Promise.all([
    supabase
      .from('organization_disciplines')
      .select('disciplines(name)')
      .eq('organization_id', org.id)
      .returns<{ disciplines: { name: string } | null }[]>(),
    can('members.read') ? q('members') : null,
    can('teams.read') ? q('teams') : null,
    can('teams.read')
      ? q('events').eq('status', 'scheduled').gte('starts_at', now.toISOString()).lte('starts_at', in7)
      : null,
    can('finance.read') ? q('member_fees').in('status', ['pending', 'partial']) : null,
    can('finance.read')
      ? supabase.from('account_balances').select('balance').eq('organization_id', org.id).eq('is_active', true)
      : null,
    can('documents.write') ? q('document_versions').eq('scan_status', 'pending') : null,
    can('legal.read') ? q('organization_compliance').eq('status', 'todo').lte('due_on', in30) : null,
    can('network.write') ? supabase.rpc('list_connections', { p_org: org.id }) : null,
  ]);
  if (disciplines.error) throw new Error('org.disciplines_failed');

  const kpis: Kpi[] = [];
  const push = (k: Omit<Kpi, 'value'>, v: number | null, alertWhenPositive = false) => {
    if (v !== null) kpis.push({ ...k, value: v, alert: alertWhenPositive && v > 0 });
  };
  push(
    { key: 'members', label: t('kpi.members'), hint: t('kpi.membersHint'), href: `${base}/members` },
    count(members),
  );
  push({ key: 'teams', label: t('kpi.teams'), hint: t('kpi.teamsHint'), href: `${base}/teams` }, count(teams));
  push({ key: 'events', label: t('kpi.events'), hint: t('kpi.eventsHint'), href: `${base}/calendar` }, count(events));
  if (balances && !balances.error) {
    const total = (balances.data as { balance: number | string }[]).reduce((s, b) => s + Number(b.balance), 0);
    kpis.push({
      key: 'balance',
      label: t('kpi.balance'),
      value: formatMoney(total, org.currency_code, org.locale),
      hint: t('kpi.balanceHint'),
      href: `${base}/finance`,
    });
  }
  push(
    { key: 'unpaid', label: t('kpi.unpaid'), hint: t('kpi.unpaidHint'), href: `${base}/finance/fees` },
    count(unpaid),
    true,
  );
  push(
    { key: 'pending', label: t('kpi.pending'), hint: t('kpi.pendingHint'), href: `${base}/documents` },
    count(pending),
    true,
  );
  push(
    { key: 'compliance', label: t('kpi.compliance'), hint: t('kpi.complianceHint'), href: `${base}/legal/compliance` },
    count(compliance),
    true,
  );
  if (connections && !connections.error) {
    const incoming = (connections.data as { status: string; outgoing: boolean }[]).filter(
      (c) => c.status === 'pending' && !c.outgoing,
    ).length;
    push(
      { key: 'network', label: t('kpi.network'), hint: t('kpi.networkHint'), href: `${base}/network` },
      incoming,
      true,
    );
  }

  const actions = [
    can('members.write') && { href: `${base}/members/new`, label: t('quick.member') },
    can('teams.write') && { href: `${base}/calendar/new`, label: t('quick.event') },
    can('documents.write') && { href: `${base}/documents`, label: t('quick.document') },
    can('finance.write') && { href: `${base}/finance/journal`, label: t('quick.transaction') },
  ].filter((a): a is { href: string; label: string } => Boolean(a));

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="sc-glow-border rounded-2xl p-6 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-navy-100 px-4 py-2 text-caption text-navy-900">
              {t(`org.type.${org.type}`)} · {org.countries?.name}
            </span>
            <h1 className="mt-4 font-heading text-h1 font-light leading-tight tracking-tight break-words text-navy-900 lg:text-display lg:leading-none">
              {org.name}
            </h1>
            <p className="mt-3 text-app text-muted-strong">
              {role.name}
              {disciplines.data.length > 0 &&
                ` · ${disciplines.data
                  .map((d) => d.disciplines?.name)
                  .filter(Boolean)
                  .join(', ')}`}
            </p>
          </div>
          {actions.length > 0 && (
            <nav aria-label={t('quick.title')} className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              {actions.map((a, i) => (
                <Link
                  key={a.href + a.label}
                  href={a.href}
                  className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-center sm:px-5 text-app font-semibold transition-transform active:scale-95 ${
                    i === 0
                      ? 'bg-orange text-navy-900 hover:bg-orange-600'
                      : 'border border-line bg-surface text-navy-900 hover:bg-canvas'
                  }`}
                >
                  {a.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </Card>

      {kpis.length > 0 && (
        <ul className="sc-stagger grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label={t('kpi.title')}>
          {kpis.map((k) => (
            <li key={k.key}>
              <Link
                href={k.href}
                className="group flex h-full min-h-32 flex-col justify-between gap-3 rounded-xl border border-glass-line bg-glass p-5 shadow-float backdrop-blur-md transition-[transform,box-shadow] duration-(--duration-base) ease-(--ease-out-soft) hover:-translate-y-0.5 hover:shadow-level3"
              >
                <span className="flex items-center justify-between gap-2 text-app font-semibold text-muted-strong">
                  {k.label}
                  {k.alert && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-orange" />}
                </span>
                <span className="font-heading text-h1 leading-none font-bold text-navy-900">
                  {typeof k.value === 'number' ? <CountUp value={k.value} /> : k.value}
                </span>
                <span className="text-caption text-muted-strong group-hover:text-navy-900">
                  {k.alert ? t('kpi.toHandle') : k.hint} →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
