import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { getOrgContext } from '@/lib/org/context';

export default async function LegalLayout({ children, params }: LayoutProps<'/app/[orgId]/legal'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('legal.read')) notFound();
  const path = (await headers()).get('x-pathname') ?? '';
  const base = `/app/${org.id}/legal`;
  const tabs = [
    { href: base, label: t('legal.library'), current: path === base || path.startsWith(`${base}/resources`) },
    { href: `${base}/templates`, label: t('legal.templates'), current: path.startsWith(`${base}/templates`) },
    { href: `${base}/compliance`, label: t('legal.compliance'), current: path.startsWith(`${base}/compliance`) },
    ...(can('legal.write')
      ? [{ href: `${base}/requests`, label: t('legal.requests'), current: path.startsWith(`${base}/requests`) }]
      : []),
  ];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t('legal.title')} className="flex flex-wrap gap-2 print:hidden">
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
      {/* M09-06: shown on every legal screen */}
      <p role="note" className="rounded-xl border border-line bg-surface p-4 text-app text-muted-strong print:hidden">
        {t('legal.disclaimer')}
      </p>
      {children}
    </div>
  );
}
