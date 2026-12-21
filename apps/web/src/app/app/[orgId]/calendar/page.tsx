import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('calendar.title') };

interface EventRow {
  id: string;
  title: string;
  type: string;
  starts_at: string;
  status: string;
  teams: { name: string } | null;
}

const pill =
  'inline-flex min-h-11 items-center rounded-full px-5 text-app font-semibold transition-transform active:scale-95';

/** E2: month grid on wide screens, day list on phones. Days are computed in the club's time zone. */
export default async function CalendarPage({ params, searchParams }: PageProps<'/app/[orgId]/calendar'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);

  const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }); // YYYY-MM-DD
  const today = localDay.format(new Date());
  const month = typeof sp.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month) ? sp.month : today.slice(0, 7);
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shift = (n: number) => new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);

  // ±1 day around the month in UTC, then grouped by the club's local day.
  const { data, error } = await supabase
    .from('events')
    .select('id, title, type, starts_at, status, teams(name)')
    .eq('organization_id', org.id)
    .gte('starts_at', new Date(first.getTime() - 86_400_000).toISOString())
    .lt('starts_at', new Date(Date.UTC(y, m, 2)).toISOString())
    .order('starts_at')
    .limit(500)
    .returns<EventRow[]>();
  if (error) throw new Error('calendar.load_failed');
  const byDay = new Map<string, EventRow[]>();
  for (const e of data) {
    const d = localDay.format(new Date(e.starts_at));
    if (d.startsWith(month)) byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }

  const time = new Intl.DateTimeFormat(org.locale, { timeZone: org.timezone, hour: '2-digit', minute: '2-digit' });
  const title = new Intl.DateTimeFormat(org.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  const dayTitle = new Intl.DateTimeFormat(org.locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const days = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const base = `/app/${org.id}/calendar`;

  const chip = (e: EventRow) => (
    <Link
      key={e.id}
      href={`${base}/${e.id}`}
      className={`block min-h-11 rounded-lg px-2 py-1 text-caption leading-tight transition-transform hover:-translate-y-0.5 ${
        e.status === 'cancelled'
          ? 'bg-canvas text-muted line-through'
          : e.type === 'match'
            ? 'bg-orange-100 text-navy-900'
            : 'bg-navy-100 text-navy-900'
      }`}
    >
      <span className="font-semibold tabular-nums">{time.format(new Date(e.starts_at))}</span> {e.title}
      {e.teams && <span className="block text-muted-strong">{e.teams.name}</span>}
    </Link>
  );

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="flex flex-wrap items-end justify-between gap-6 rounded-2xl p-8">
        <div>
          <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
            {t('calendar.title')}
          </h1>
          <p className="mt-3 font-heading text-h3 capitalize text-muted-strong">{title}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${base}?month=${shift(-1)}`}
            className={`${pill} border border-line bg-surface text-navy-900`}
            aria-label={t('calendar.prev')}
          >
            ←
          </Link>
          <Link
            href={`${base}?month=${shift(1)}`}
            className={`${pill} border border-line bg-surface text-navy-900`}
            aria-label={t('calendar.next')}
          >
            →
          </Link>
          {can('teams.write') && (
            <Link href={`${base}/new`} className={`${pill} sc-shine bg-orange text-navy-900 hover:bg-orange-600`}>
              {t('event.new')}
            </Link>
          )}
        </div>
      </Card>

      <Card className="hidden rounded-2xl md:block">
        <div className="grid grid-cols-7 gap-2 text-center text-caption text-muted-strong">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <div key={d}>{t(`weekday.${d}`)}</div>
          ))}
        </div>
        <ol className="mt-2 grid grid-cols-7 gap-2">
          {Array.from({ length: lead }, (_, i) => (
            <li key={`pad-${i}`} aria-hidden />
          ))}
          {days.map((d) => (
            <li
              key={d}
              aria-current={d === today ? 'date' : undefined}
              className="flex min-h-28 flex-col gap-1 rounded-xl border border-line p-2 aria-[current]:border-orange aria-[current]:bg-orange-100/40"
            >
              <span className="text-caption font-semibold text-navy-900 tabular-nums">{Number(d.slice(8))}</span>
              {(byDay.get(d) ?? []).map(chip)}
            </li>
          ))}
        </ol>
      </Card>

      <Card className="rounded-2xl md:hidden">
        {byDay.size === 0 ? (
          <p className="text-app text-muted-strong">{t('calendar.empty')}</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {[...byDay.entries()].map(([d, evs]) => (
              <li key={d}>
                <h2 className="mb-2 text-app font-bold capitalize text-navy-900">
                  {dayTitle.format(new Date(`${d}T00:00:00Z`))}
                </h2>
                <div className="flex flex-col gap-2">{evs.map(chip)}</div>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
