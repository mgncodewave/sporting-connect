import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { getOrgContext } from '@/lib/org/context';

export default async function NetworkLayout({ children, params }: LayoutProps<'/app/[orgId]/network'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('network.read')) notFound();
  const path = (await headers()).get('x-pathname') ?? '';
  const base = `/app/${org.id}/network`;
  const tabs = [
    {
      href: base,
      label: t('network.directory'),
      current: path === base || path.startsWith(`${base}/orgs`) || path.startsWith(`${base}/connections`),
    },
    { href: `${base}/posts`, label: t('network.posts'), current: path.startsWith(`${base}/posts`) },
    { href: `${base}/profile`, label: t('network.profile'), current: path.startsWith(`${base}/profile`) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t('network.title')} className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.current ? 'page' : undefined}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-app font-semibold text-navy-900 transition-transform active:scale-95 aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {!can('network.write') && (
        <p role="status" className="rounded-xl border border-line bg-surface p-4 text-app text-muted-strong">
          {t('network.readOnly')}
        </p>
      )}
      {children}
    </div>
  );
}
