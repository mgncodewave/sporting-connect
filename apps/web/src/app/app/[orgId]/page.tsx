import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { CountUp } from '@/components/count-up';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('nav.overview') };

export default async function OrgOverviewPage({ params }: PageProps<'/app/[orgId]'>) {
  const { orgId } = await params;
  const { supabase, org, role, can } = await getOrgContext(orgId);
  const { data: disciplines, error } = await supabase
    .from('organization_disciplines')
    .select('disciplines(name)')
    .eq('organization_id', org.id)
    .returns<{ disciplines: { name: string } | null }[]>();
  if (error) throw new Error('org.disciplines_failed');
  const members = can('members.read')
    ? await supabase.from('members').select('id', { count: 'exact', head: true }).eq('organization_id', org.id)
    : null;

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="sc-glow-border rounded-2xl p-8 sm:p-10">
        <span className="inline-flex rounded-full bg-navy-100 px-4 py-2 text-caption text-navy-900">
          {t(`org.type.${org.type}`)} · {org.countries?.name}
        </span>
        <h1 className="mt-6 font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {org.name}
        </h1>
        <p className="mt-4 text-body text-muted-strong">
          {role.name} · {org.currency_code} · {org.timezone}
        </p>
        {members && members.count !== null && (
          <div className="mt-8 flex items-center gap-4">
            <span className="flex size-20 shrink-0 flex-col items-center justify-center rounded-full bg-navy-900 text-surface">
              <span className="font-heading text-h2 font-bold leading-none">
                <CountUp value={members.count} />
              </span>
            </span>
            <Link
              href={`/app/${org.id}/members`}
              className="inline-flex min-h-11 items-center text-app font-semibold text-navy-900 hover:underline"
            >
              {t('org.members')} →
            </Link>
          </div>
        )}
      </Card>
      <Card className="rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">{t('org.disciplines')}</h2>
        <ul className="sc-stagger mt-4 flex flex-wrap gap-2">
          {disciplines.map((d) => (
            <li key={d.disciplines?.name} className="rounded-full border border-line px-4 py-2 text-app">
              {d.disciplines?.name}
            </li>
          ))}
        </ul>
        <Link
          href={`/app/${org.id}/settings`}
          className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy-900 px-6 text-app font-semibold text-surface hover:bg-navy"
        >
          {t('nav.settings')}
        </Link>
      </Card>
    </div>
  );
}
