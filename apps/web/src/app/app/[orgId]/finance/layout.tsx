import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { getOrgContext } from '@/lib/org/context';

export default async function FinanceLayout({ children, params }: LayoutProps<'/app/[orgId]/finance'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('finance.read')) notFound();
  const path = (await headers()).get('x-pathname') ?? '';
  const base = `/app/${org.id}/finance`;
  const tabs = [
    { href: base, label: t('finance.title'), current: path === base },
    { href: `${base}/journal`, label: t('finance.journal'), current: path.startsWith(`${base}/journal`) },
    { href: `${base}/fees`, label: t('finance.fees'), current: path.startsWith(`${base}/fees`) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t('finance.title')} className="flex flex-wrap gap-2 print:hidden">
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
      {!can('finance.write') && (
        <p role="status" className="rounded-xl border border-line bg-surface p-4 text-app text-muted-strong">
          {t('finance.readOnly')}
        </p>
      )}
      {children}
    </div>
  );
}
