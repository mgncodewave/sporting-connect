import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.templates') };

/** M09-02 */
export default async function LegalTemplatesPage({ params }: PageProps<'/app/[orgId]/legal/templates'>) {
  const { orgId } = await params;
  const { supabase, org } = await getOrgContext(orgId);
  const { data, error } = await supabase
    .from('legal_templates')
    .select('id, category, name, version')
    .eq('country_id', org.country_id)
    .order('category')
    .order('name')
    .limit(200);
  if (error) throw new Error('legal.load_failed');

  return (
    <Card className="sc-stagger rounded-2xl p-8">
      <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
        {t('legal.templates')}
      </h1>
      {data.length === 0 ? (
        <p className="mt-6 text-app text-muted-strong">{t('legal.emptyPack')}</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {data.map((tpl) => (
            <li key={tpl.id}>
              <Link
                href={`/app/${org.id}/legal/templates/${tpl.id}`}
                className="flex min-h-11 flex-col rounded-xl border border-line p-3 text-app hover:bg-canvas"
              >
                <span className="text-caption font-semibold text-orange-strong">{t(`legal.cat.${tpl.category}`)}</span>
                <span className="font-semibold text-navy-900">{tpl.name}</span>
                <span className="text-caption text-muted-strong">
                  {t('legal.version')} {tpl.version}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
