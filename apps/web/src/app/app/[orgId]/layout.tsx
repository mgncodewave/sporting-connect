import { ActiveLink } from '@/components/active-link';
import { PageTransition } from '@/components/page-transition';
import Link from 'next/link';
import { t } from '@sc/shared';
import { PillNav } from '@sc/ui';
import { NavScroller } from '@/components/nav-scroller';
import { HelpLink } from '@/components/help-link';
import { getOrgContext } from '@/lib/org/context';

export default async function OrgLayout({ children, params }: LayoutProps<'/app/[orgId]'>) {
  const { orgId } = await params;
  const { supabase, org } = await getOrgContext(orgId);
  const [{ data: orgs }, { count: unread }] = await Promise.all([
    supabase.from('organizations').select('id, name').order('name'),
    supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);

  const base = `/app/${org.id}`;
  const nav = [
    { href: base, label: t('nav.overview'), exact: true },
    { href: `${base}/members`, label: t('nav.members') },
    { href: `${base}/teams`, label: t('nav.teams') },
    { href: `${base}/calendar`, label: t('nav.calendar') },
    { href: `${base}/documents`, label: t('nav.documents') },
    { href: `${base}/network`, label: t('nav.network') },
    { href: `${base}/legal`, label: t('nav.legal') },
    { href: `${base}/finance`, label: t('nav.finance') },
    { href: `${base}/stats`, label: t('nav.stats') },
    { href: `${base}/settings`, label: t('nav.settings') },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        {/* M01-06: switch between organizations */}
        <details className="relative">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-glass-line bg-glass px-5 font-heading text-body font-bold text-navy-900 shadow-float backdrop-blur-md transition-transform active:scale-95">
            {org.short_name || org.name}
            <span aria-hidden>▾</span>
            <span className="sr-only">{t('nav.switchOrg')}</span>
          </summary>
          <ul className="absolute z-30 mt-2 flex min-w-64 animate-rise flex-col gap-1 rounded-lg bg-surface p-2 shadow-level3">
            {(orgs ?? []).map((o) => (
              <li key={o.id}>
                <a
                  href={`/app/${o.id}`}
                  aria-current={o.id === org.id ? 'true' : undefined}
                  className="flex min-h-11 items-center rounded-md px-3 text-app text-ink hover:bg-canvas aria-[current]:font-semibold"
                >
                  {o.name}
                </a>
              </li>
            ))}
            <li className="border-t border-line pt-1">
              <Link
                href="/app"
                className="flex min-h-11 items-center rounded-md px-3 text-app text-link hover:bg-canvas"
              >
                {t('nav.allOrgs')}
              </Link>
            </li>
          </ul>
        </details>
        <div className="flex min-w-0 max-w-full items-center gap-3">
          <NavScroller>
            <PillNav
              items={nav}
              label={org.name}
              renderLink={(it, className) => (
                <ActiveLink href={it.href} exact={it.exact} also={it.also} className={className}>
                  {it.label}
                </ActiveLink>
              )}
            />
          </NavScroller>
          <HelpLink base={base} />
          {/* M10-01: in-app notifications */}
          <ActiveLink
            href={`${base}/notifications`}
            className="relative inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-glass-line bg-glass px-4 text-app font-semibold text-navy-900 shadow-float backdrop-blur-md"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2">
              <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            <span className="sr-only">{t('notifications.title')}</span>
            {unread ? (
              <span className="rounded-full bg-orange-500 px-2 text-caption font-bold text-navy-900">
                {unread}
                <span className="sr-only"> {t('notifications.unread')}</span>
              </span>
            ) : null}
          </ActiveLink>
        </div>
      </div>
      <PageTransition>{children}</PageTransition>
    </div>
  );
}
