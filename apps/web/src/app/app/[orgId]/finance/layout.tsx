import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { ActiveLink } from '@/components/active-link';
import { getOrgContext } from '@/lib/org/context';

export default async function FinanceLayout({ children, params }: LayoutProps<'/app/[orgId]/finance'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('finance.read')) notFound();
  const base = `/app/${org.id}/finance`;
  const tabs = [
    { href: base, label: t('finance.title'), exact: true },
    { href: `${base}/journal`, label: t('finance.journal') },
    { href: `${base}/fees`, label: t('finance.fees') },
    { href: `${base}/budget`, label: t('budget.title') },
    { href: `${base}/report`, label: t('report.title') },
  ];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t('finance.title')} className="flex flex-wrap gap-2 print:hidden">
        {tabs.map((tab) => (
          <ActiveLink
            key={tab.href}
            href={tab.href}
            exact={tab.exact}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-app font-semibold text-navy-900 transition-transform active:scale-95 aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
          >
            {tab.label}
          </ActiveLink>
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
