import type { Metadata } from 'next';
import Link from 'next/link';
import { LEGAL_CATEGORIES, t, type LegalCategory } from '@sc/shared';
import { Card } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.library') };

/** M09-01: the published pack of the organization's country (RLS filters country and status). */
export default async function LegalLibraryPage({ params, searchParams }: PageProps<'/app/[orgId]/legal'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org } = await getOrgContext(orgId);
  const category = LEGAL_CATEGORIES.includes(sp.category as LegalCategory) ? (sp.category as LegalCategory) : '';
  let query = supabase
    .from('legal_resources')
    .select('id, category, title, summary')
    .eq('country_id', org.country_id)
    .order('category')
    .order('title')
    .limit(200);
  if (category) query = query.eq('category', category);
  const { data, error } = await query;
  if (error) throw new Error('legal.load_failed');

  return (
    <Card className="sc-stagger rounded-2xl p-8">
      <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
        {t('legal.library')}
      </h1>
      <form className="mt-6 flex flex-wrap items-end gap-4">
        <SelectField id="l-cat" name="category" defaultValue={category} label={t('legal.category')}>
          <option value="">{t('legal.any')}</option>
          {LEGAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`legal.cat.${c}`)}
            </option>
          ))}
        </SelectField>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-full bg-navy-900 px-6 font-semibold text-surface active:scale-95"
        >
          {t('legal.filter')}
        </button>
      </form>
      {data.length === 0 ? (
        <p className="mt-6 text-app text-muted-strong">{t('legal.emptyPack')}</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {data.map((r) => (
            <li key={r.id}>
              <Link
                href={`/app/${org.id}/legal/resources/${r.id}`}
                className="flex min-h-11 flex-col rounded-xl border border-line p-3 text-app hover:bg-canvas"
              >
                <span className="text-caption font-semibold text-orange-strong">{t(`legal.cat.${r.category}`)}</span>
                <span className="font-semibold text-navy-900">{r.title}</span>
                <span className="text-caption text-muted-strong">{r.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
