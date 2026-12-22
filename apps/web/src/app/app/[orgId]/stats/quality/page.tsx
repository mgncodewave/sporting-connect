import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, type MessageKey } from '@sc/shared';
import { Card } from '@sc/ui';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('quality.title') };

interface Row {
  id: string;
  member_number: string;
  first_name: string;
  last_name: string;
  completeness_score: number;
  birth_date: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  photo_url: string | null;
}

// Same six optional fields as the completeness_score column (S2 migration).
const FIELDS: { key: keyof Row; label: MessageKey }[] = [
  { key: 'birth_date', label: 'quality.field.birth_date' },
  { key: 'gender', label: 'quality.field.gender' },
  { key: 'phone', label: 'quality.field.phone' },
  { key: 'email', label: 'quality.field.email' },
  { key: 'address', label: 'quality.field.address' },
  { key: 'photo_url', label: 'quality.field.photo' },
];

/** M11-02: completeness per record, least complete first, with what is missing and a link to fix it. */
export default async function QualityPage({ params }: PageProps<'/app/[orgId]/stats/quality'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('members.read')) notFound();
  const { data, error } = await supabase
    .from('members')
    .select(
      'id, member_number, first_name, last_name, completeness_score, birth_date, gender, phone, email, address, photo_url',
    )
    .eq('organization_id', org.id)
    .eq('status', 'active')
    .lt('completeness_score', 100)
    .order('completeness_score')
    .order('last_name')
    .limit(100)
    .returns<Row[]>();
  if (error) throw new Error('quality.load_failed');

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="rounded-2xl p-6 sm:p-10">
        {can('stats.read') && (
          <Link
            href={`/app/${org.id}/stats`}
            className="inline-flex min-h-11 items-center text-app text-link hover:underline"
          >
            ← {t('nav.stats')}
          </Link>
        )}
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('quality.title')}</h1>
        <p className="mt-2 max-w-2xl text-app text-muted-strong">{t('quality.intro')}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        {data.length === 0 ? (
          <p className="text-app text-muted-strong">{t('quality.allComplete')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/app/${org.id}/members/${m.id}`}
                  className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg p-3 hover:bg-surface"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-app font-semibold text-navy-900">
                      {m.first_name} {m.last_name}{' '}
                      <span className="font-normal text-muted-strong tabular-nums">· {m.member_number}</span>
                    </span>
                    <span className="text-caption text-muted-strong">
                      {t('quality.missing')}{' '}
                      {FIELDS.filter((f) => !m[f.key])
                        .map((f) => t(f.label))
                        .join(', ')}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-caption font-bold tabular-nums ${
                      m.completeness_score < 50 ? 'bg-orange-100 text-orange-strong' : 'bg-navy-100 text-navy-900'
                    }`}
                  >
                    {m.completeness_score} %
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data.length === 100 && <p className="text-caption text-muted-strong">{t('quality.first100')}</p>}
      </Card>
    </div>
  );
}
