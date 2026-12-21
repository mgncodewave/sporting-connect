import { headers } from 'next/headers';
import Link from 'next/link';
import { t } from '@sc/shared';
import { PillNav } from '@sc/ui';
import { getOrgContext } from '@/lib/org/context';

export default async function OrgLayout({ children, params }: LayoutProps<'/app/[orgId]'>) {
  const { orgId } = await params;
  const { supabase, org } = await getOrgContext(orgId);
  const path = (await headers()).get('x-pathname') ?? '';
  const { data: orgs } = await supabase.from('organizations').select('id, name').order('name');

  const base = `/app/${org.id}`;
  const nav = [
    { href: base, label: t('nav.overview'), current: path === base },
    { href: `${base}/members`, label: t('nav.members'), current: path.startsWith(`${base}/members`) },
    { href: `${base}/teams`, label: t('nav.teams'), current: path.startsWith(`${base}/teams`) },
    { href: `${base}/calendar`, label: t('nav.calendar'), current: path.startsWith(`${base}/calendar`) },
    { href: `${base}/finance`, label: t('nav.finance'), current: path.startsWith(`${base}/finance`) },
    { href: `${base}/settings`, label: t('nav.settings'), current: path.startsWith(`${base}/settings`) },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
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
        <PillNav items={nav} label={org.name} />
      </div>
      {children}
    </div>
  );
}
