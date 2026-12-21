import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { ImportForm } from '@/components/import-form';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('import.title') };

export default async function ImportMembersPage({ params }: PageProps<'/app/[orgId]/members/import'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('members.write')) notFound();
  const base = `/app/${org.id}/members`;
  return (
    <Card className="rounded-2xl p-8 sm:p-10">
      <Link href={base} className="inline-flex min-h-11 items-center text-app text-link hover:underline">
        ← {t('member.back')}
      </Link>
      <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900">{t('import.title')}</h1>
      <ImportForm orgId={org.id} templateHref={`${base}/template`} />
    </Card>
  );
}
