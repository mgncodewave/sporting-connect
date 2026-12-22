import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.library') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

export default async function LegalResourcePage({ params }: PageProps<'/app/[orgId]/legal/resources/[resourceId]'>) {
  const { orgId, resourceId } = await params;
  if (!uuidSchema.safeParse(resourceId).success) notFound();
  const { supabase, org } = await getOrgContext(orgId);
  const { data: r, error } = await supabase
    .from('legal_resources')
    .select('title, category, summary, body, source_ref, reviewed_at')
    .eq('id', resourceId)
    .eq('country_id', org.country_id)
    .maybeSingle();
  if (error) throw new Error('legal.load_failed');
  if (!r) notFound();

  return (
    <Card className="sc-stagger mx-auto w-full max-w-3xl rounded-2xl p-8">
      <Link
        href={`/app/${org.id}/legal`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline print:hidden"
      >
        ← {t('legal.back')}
      </Link>
      <p className="text-caption font-semibold text-orange-strong">{t(`legal.cat.${r.category}`)}</p>
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{r.title}</h1>
      <p className="mt-2 text-body text-muted-strong">{r.summary}</p>
      <div className="mt-6 whitespace-pre-line text-body text-ink">{r.body}</div>
      <p className="mt-6 text-caption text-muted-strong">
        {t('legal.reviewedAt')} {dmy(r.reviewed_at)}
        {r.source_ref && ` · ${t('legal.source')} : ${r.source_ref}`}
      </p>
    </Card>
  );
}
