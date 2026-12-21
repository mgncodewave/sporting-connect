import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { MemberForm } from '@/components/member-form';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('members.add') };

export default async function NewMemberPage({ params }: PageProps<'/app/[orgId]/members/new'>) {
  const { orgId } = await params;
  const { org, can } = await getOrgContext(orgId);
  if (!can('members.write')) notFound();
  return (
    <Card className="rounded-2xl p-8 sm:p-10">
      <Link
        href={`/app/${org.id}/members`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline"
      >
        ← {t('member.back')}
      </Link>
      <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900">{t('members.add')}</h1>
      <MemberForm orgId={org.id} />
    </Card>
  );
}
