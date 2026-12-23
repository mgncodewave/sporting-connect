import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { linkButton } from '@/components/site/link-button';
import { PageHero } from '@/components/site/page-hero';
import type { DirectoryRow } from '@/lib/network/types';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/annuaire', t('site.nav.directory'), t('site.directory.lead'));

const TYPES = ['club', 'association', 'league', 'federation'] as const;
type OrgType = (typeof TYPES)[number];

/** Public directory: search_directory only returns organizations whose visibility is « public » to visitors. */
export default async function PublicDirectoryPage({ searchParams }: PageProps<'/annuaire'>) {
  const sp = await searchParams;
  const q =
    typeof sp.q === 'string'
      ? sp.q
          .replace(/[^\p{L}\p{N} '-]/gu, '')
          .trim()
          .slice(0, 60)
      : '';
  const discipline =
    typeof sp.discipline === 'string' && /^[a-z][a-z0-9_]{1,49}$/.test(sp.discipline) ? sp.discipline : '';
  const type = TYPES.includes(sp.type as OrgType) ? (sp.type as OrgType) : undefined;

  const supabase = await createSupabaseServerClient();
  const [dir, disciplines] = await Promise.all([
    supabase.rpc('search_directory', { p_q: q || undefined, p_discipline: discipline || undefined, p_type: type }),
    supabase.from('disciplines').select('code, name').order('name'),
  ]);
  if (dir.error || disciplines.error) throw new Error('site.directory_load_failed');
  const rows = (dir.data ?? []) as DirectoryRow[]; // untyped client: rows of the S6 function
  const dname = new Map(disciplines.data.map((d) => [d.code, d.name]));

  return (
    <div className="sc-stagger flex flex-col gap-8">
      <PageHero title={t('site.directory.title')} lead={t('site.directory.lead')}>
        <Link href="/signup" className={linkButton('primary', 'w-fit')}>
          {t('site.directory.join')}
        </Link>
      </PageHero>
      <Card className="rounded-2xl">
        <form role="search" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <TextField id="d-q" name="q" type="search" defaultValue={q} label={t('network.search')} />
          <SelectField id="d-disc" name="discipline" defaultValue={discipline} label={t('network.discipline')}>
            <option value="">{t('network.any')}</option>
            {disciplines.data.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </SelectField>
          <SelectField id="d-type" name="type" defaultValue={type ?? ''} label={t('network.type')}>
            <option value="">{t('network.any')}</option>
            {TYPES.map((v) => (
              <option key={v} value={v}>
                {t(`org.type.${v}`)}
              </option>
            ))}
          </SelectField>
          <div className="flex items-end">
            <button type="submit" className={linkButton('dark', 'w-full')}>
              {t('network.filter')}
            </button>
          </div>
        </form>
      </Card>
      {rows.length === 0 ? (
        <Card className="rounded-2xl text-center">
          <p className="text-app text-muted-strong">{t('site.directory.empty')}</p>
        </Card>
      ) : (
        <ul className="sc-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((o) => (
            <li key={o.id}>
              <Card className="flex h-full items-start gap-4 rounded-xl">
                <span
                  aria-hidden
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-navy-900 font-heading text-h3 font-bold text-orange"
                >
                  {(o.short_name || o.name).charAt(0).toUpperCase()}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="font-heading text-h4 font-bold break-words text-navy-900">{o.name}</h2>
                  <p className="text-caption text-muted-strong">
                    {t(`org.type.${o.type}`)} · {[o.city, o.country_name].filter(Boolean).join(', ')}
                  </p>
                  {o.disciplines.length > 0 && (
                    <ul className="mt-1 flex flex-wrap gap-1">
                      {o.disciplines.map((d) => (
                        <li key={d} className="rounded-full bg-orange-100 px-3 py-1 text-caption text-orange-strong">
                          {dname.get(d) ?? d}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
