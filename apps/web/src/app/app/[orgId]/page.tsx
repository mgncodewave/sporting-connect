import type { Metadata } from 'next';
import Link from 'next/link';
import { formatMoney, t } from '@sc/shared';
import { Card } from '@sc/ui';
import { CountUp } from '@/components/count-up';
import { ColumnChart } from '@/components/dashboard/column-chart';
import { Icon, type IconName } from '@/components/dashboard/icons';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('nav.overview') };

interface Kpi {
  key: IconKey;
  label: string;
  value: number | string;
  hint: string;
  href: string;
  alert?: boolean;
}

type IconKey = 'members' | 'teams' | 'events' | 'balance' | 'unpaid' | 'pending' | 'compliance' | 'network';
const ICONS: Record<IconKey, IconName> = {
  members: 'members',
  teams: 'teams',
  events: 'calendar',
  balance: 'wallet',
  unpaid: 'coins',
  pending: 'file',
  compliance: 'scale',
  network: 'link',
};
const MONTHS = 6;

const count = (r: { count: number | null; error: unknown } | null) => (r && !r.error ? (r.count ?? 0) : null);

/** Overview: one figure per module the role can read, each linking to where to act. */
export default async function OrgOverviewPage({ params }: PageProps<'/app/[orgId]'>) {
  const { orgId } = await params;
  const { supabase, userId, org, role, can } = await getOrgContext(orgId);
  const base = `/app/${org.id}`;
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 86_400_000).toISOString();
  const in30 = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  const growthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));
  const q = (table: string) =>
    supabase.from(table).select('id', { count: 'exact', head: true }).eq('organization_id', org.id);

  const [
    disciplines,
    members,
    teams,
    events,
    unpaid,
    balances,
    pending,
    compliance,
    connections,
    profile,
    joined,
    agenda,
    recent,
  ] = await Promise.all([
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
    supabase.from('profiles').select('first_name').eq('user_id', userId).maybeSingle(),
    can('members.read')
      ? supabase
          .from('members')
          .select('joined_on')
          .eq('organization_id', org.id)
          .gte('joined_on', growthStart.toISOString().slice(0, 10))
          .limit(5000) // shortcut: counts in the page, move to an SQL aggregate past a few thousand sign-ups per half-year
      : null,
    can('teams.read')
      ? supabase
          .from('events')
          .select('id, title, type, starts_at')
          .eq('organization_id', org.id)
          .eq('status', 'scheduled')
          .gte('starts_at', now.toISOString())
          .order('starts_at')
          .limit(4)
      : null,
    can('members.read')
      ? supabase
          .from('members')
          .select('id, first_name, last_name, member_number')
          .eq('organization_id', org.id)
          .order('created_at', { ascending: false })
          .limit(5)
      : null,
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

  const monthLabel = new Intl.DateTimeFormat(org.locale, { month: 'short', timeZone: 'UTC' });
  const growth =
    joined && !joined.error
      ? Array.from({ length: MONTHS }, (_, i) => {
          const d = new Date(Date.UTC(growthStart.getUTCFullYear(), growthStart.getUTCMonth() + i, 1));
          const key = d.toISOString().slice(0, 7);
          return {
            label: monthLabel.format(d).replace('.', ''),
            value: (joined.data as { joined_on: string }[]).filter((m) => m.joined_on.startsWith(key)).length,
          };
        })
      : null;
  const zoned = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(org.locale, { ...opts, timeZone: org.timezone });
  const today = zoned({ weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const day = zoned({ day: '2-digit' });
  const month = zoned({ month: 'short' });
  const time = zoned({ hour: '2-digit', minute: '2-digit' });
  const firstName = profile.data?.first_name?.trim();
  const greeting = firstName ? t('dash.hello').replace('{name}', firstName) : t('dash.helloAnon');
  const upcoming =
    agenda && !agenda.error ? (agenda.data as { id: string; title: string; type: string; starts_at: string }[]) : null;
  const latest =
    recent && !recent.error
      ? (recent.data as { id: string; first_name: string; last_name: string; member_number: string }[])
      : null;

  const actions = [
    can('members.write') && { href: `${base}/members/new`, label: t('quick.member') },
    can('teams.write') && { href: `${base}/calendar/new`, label: t('quick.event') },
    can('documents.write') && { href: `${base}/documents`, label: t('quick.document') },
    can('finance.write') && { href: `${base}/finance/journal`, label: t('quick.transaction') },
  ].filter((a): a is { href: string; label: string } => Boolean(a));

  const sectionTitle = 'font-heading text-h3 font-bold text-navy-900';
  const seeAll = 'inline-flex min-h-11 items-center text-app font-semibold text-link hover:underline';

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <section className="relative isolate overflow-hidden rounded-2xl bg-navy-900 p-6 text-surface shadow-level3 sm:p-10">
        <span aria-hidden className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-orange/35 blur-3xl" />
        <span
          aria-hidden
          className="absolute -bottom-28 left-1/3 -z-10 size-72 rounded-full bg-sport-blue/30 blur-3xl"
        />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <p className="text-app text-navy-100">
              {greeting} · <span className="first-letter:uppercase">{today}</span>
            </p>
            <h1 className="mt-3 font-heading text-h1 leading-tight font-light tracking-tight break-words lg:text-display lg:leading-none">
              {org.name}
            </h1>
            <p className="mt-4 flex flex-wrap gap-2 text-caption">
              <span className="rounded-full bg-surface/10 px-3 py-1.5">
                {t(`org.type.${org.type}`)} · {org.countries?.name}
              </span>
              <span className="rounded-full bg-surface/10 px-3 py-1.5">{role.name}</span>
              {disciplines.data.map(
                (d) =>
                  d.disciplines && (
                    <span key={d.disciplines.name} className="rounded-full bg-surface/10 px-3 py-1.5">
                      {d.disciplines.name}
                    </span>
                  ),
              )}
            </p>
          </div>
          {actions.length > 0 && (
            <nav aria-label={t('quick.title')} className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              {actions.map((a, i) => (
                <Link
                  key={a.href + a.label}
                  href={a.href}
                  className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-center text-app font-semibold transition-transform active:scale-95 sm:px-5 ${
                    i === 0
                      ? 'bg-orange text-navy-900 hover:bg-orange-600'
                      : 'border border-surface/25 text-surface hover:bg-surface/10'
                  }`}
                >
                  {a.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </section>

      {kpis.length > 0 && (
        <ul className="sc-stagger grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label={t('kpi.title')}>
          {kpis.map((k) => (
            <li key={k.key}>
              <Link
                href={k.href}
                className="group flex h-full min-h-36 flex-col justify-between gap-3 rounded-xl border border-glass-line bg-glass p-5 shadow-float backdrop-blur-md transition-[transform,box-shadow] duration-(--duration-base) ease-(--ease-out-soft) hover:-translate-y-0.5 hover:shadow-level3"
              >
                <span className="flex items-start justify-between gap-2">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-md ${
                      k.alert ? 'bg-orange-100 text-orange-strong' : 'bg-navy-100 text-navy-500'
                    }`}
                  >
                    <Icon name={ICONS[k.key]} />
                  </span>
                  {k.alert && (
                    <span className="rounded-full bg-orange-100 px-2.5 py-1 text-caption font-semibold text-orange-strong">
                      {t('kpi.toHandle')}
                    </span>
                  )}
                </span>
                <span className="font-heading text-h1 leading-none font-bold break-words text-navy-900">
                  {typeof k.value === 'number' ? <CountUp value={k.value} /> : k.value}
                </span>
                <span className="text-app font-semibold text-muted-strong group-hover:text-navy-900">
                  {k.label}
                  <span className="block text-caption font-normal">{k.hint} →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(growth || upcoming) && (
        <div className="grid gap-6 lg:grid-cols-3">
          {growth && (
            <Card className="flex flex-col gap-4 lg:col-span-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className={sectionTitle}>{t('dash.growth')}</h2>
                  <p className="text-caption text-muted-strong">{t('dash.growthHint')}</p>
                </div>
                <p className="font-heading text-h2 font-bold text-navy-900">
                  {t('dash.growthTotal').replace('{n}', String(growth.reduce((sum, g) => sum + g.value, 0)))}
                </p>
              </div>
              <ColumnChart data={growth} caption={`${t('dash.growth')} — ${t('dash.growthHint')}`} />
            </Card>
          )}
          {upcoming && (
            <Card className="flex flex-col gap-4">
              <h2 className={sectionTitle}>{t('dash.agenda')}</h2>
              {upcoming.length === 0 ? (
                <p className="text-app text-muted-strong">{t('dash.agendaEmpty')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {upcoming.map((e) => {
                    const at = new Date(e.starts_at);
                    return (
                      <li key={e.id}>
                        <Link
                          href={`${base}/calendar/${e.id}`}
                          className="flex min-h-14 items-center gap-3 rounded-lg p-2 hover:bg-surface"
                        >
                          <span className="grid w-12 shrink-0 place-items-center rounded-md bg-navy-900 py-1.5 text-surface">
                            <span className="font-heading text-h4 leading-none font-bold">{day.format(at)}</span>
                            <span className="text-caption leading-tight">{month.format(at).replace('.', '')}</span>
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-app font-semibold text-navy-900">{e.title}</span>
                            <span className="text-caption text-muted-strong">
                              {t(`eventType.${e.type}`)} · {time.format(at)}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link href={`${base}/calendar`} className={`${seeAll} mt-auto`}>
                {t('dash.agendaAll')} →
              </Link>
            </Card>
          )}
        </div>
      )}

      {latest && (
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={sectionTitle}>{t('dash.recent')}</h2>
            <Link href={`${base}/members`} className={seeAll}>
              {t('dash.recentAll')} →
            </Link>
          </div>
          {latest.length === 0 ? (
            <p className="text-app text-muted-strong">{t('dash.recentEmpty')}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {latest.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`${base}/members/${m.id}`}
                    className="flex min-h-14 items-center gap-3 rounded-lg p-2 hover:bg-surface"
                  >
                    <span
                      aria-hidden
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-orange-100 font-heading text-app font-bold text-orange-strong"
                    >
                      {(m.first_name[0] ?? '') + (m.last_name[0] ?? '')}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-app font-semibold text-navy-900">
                        {m.first_name} {m.last_name}
                      </span>
                      <span className="text-caption text-muted-strong">{m.member_number}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
