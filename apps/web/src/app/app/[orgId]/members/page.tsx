import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MEMBER_STATUSES, t } from '@sc/shared';
import { Alert, Button, Card } from '@sc/ui';
import { CountUp } from '@/components/count-up';
import { SelectField } from '@/components/select-field';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('members.title') };

const PAGE_SIZE = 25;

interface Row {
  id: string;
  member_number: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  member_type: string;
  status: string;
  completeness_score: number;
}

const pill =
  'inline-flex min-h-11 items-center rounded-full px-5 text-app font-semibold transition-transform active:scale-95';

export default async function MembersPage({ params, searchParams }: PageProps<'/app/[orgId]/members'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('members.read')) notFound();

  // Only letters, digits, spaces and . @ + - ' : nothing that could alter the PostgREST filter syntax.
  const q = (typeof sp.q === 'string' ? sp.q : '')
    .replace(/[^\p{L}\p{N} .@+'-]/gu, '')
    .trim()
    .slice(0, 60);
  const status = MEMBER_STATUSES.find((s) => s === sp.status);
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  let query = supabase
    .from('members')
    .select('id, member_number, first_name, last_name, phone, member_type, status, completeness_score', {
      count: 'exact',
    })
    .eq('organization_id', org.id)
    .order('last_name')
    .order('first_name')
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const like = `%${q}%`;
    query = query.or(
      `last_name.ilike.${like},first_name.ilike.${like},email.ilike.${like},phone.ilike.${like},member_number.ilike.${like}`,
    );
  }
  if (status) query = query.eq('status', status);
  const { data: rows, count, error } = await query.returns<Row[]>();
  if (error) throw new Error('members.load_failed');

  const base = `/app/${org.id}/members`;
  const pageHref = (p: number) => {
    const u = new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) });
    return `${base}?${u}`;
  };
  const total = count ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="flex flex-wrap items-end justify-between gap-6 rounded-2xl p-8">
        <div>
          <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
            {t('members.title')}
          </h1>
          <p className="mt-3 text-body text-muted-strong">
            <span className="font-heading text-h2 font-bold text-navy-900">
              <CountUp value={total} />
            </span>{' '}
            {t('members.total')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('members.write') && (
            <>
              <Link href={`${base}/new`} className={`${pill} sc-shine bg-orange text-navy-900 hover:bg-orange-600`}>
                {t('members.add')}
              </Link>
              <Link href={`${base}/import`} className={`${pill} bg-navy-900 text-surface hover:bg-navy`}>
                {t('members.import')}
              </Link>
            </>
          )}
          {/* Plain links: the browser downloads the file, no client JavaScript needed. */}
          <a href={`${base}/export?format=xlsx`} className={`${pill} border border-line bg-surface text-navy-900`}>
            {t('members.exportXlsx')}
          </a>
          <a href={`${base}/export?format=csv`} className={`${pill} border border-line bg-surface text-navy-900`}>
            {t('members.exportCsv')}
          </a>
        </div>
      </Card>

      {!can('members.write') && <Alert tone="info">{t('members.readOnly')}</Alert>}

      <Card className="rounded-2xl">
        <form role="search" className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-60 flex-1 flex-col gap-1.5">
            <label htmlFor="m-q" className="text-app font-medium text-ink">
              {t('members.search')}
            </label>
            <input
              id="m-q"
              name="q"
              type="search"
              defaultValue={q}
              maxLength={60}
              className="min-h-11 rounded-full border border-line bg-surface px-5 text-body text-ink hover:border-line-strong"
            />
          </div>
          <SelectField id="m-status" name="status" label={t('member.status')} defaultValue={status ?? ''}>
            <option value="">{t('members.allStatuses')}</option>
            {MEMBER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`memberStatus.${s}`)}
              </option>
            ))}
          </SelectField>
          <Button type="submit" variant="dark">
            {t('members.searchButton')}
          </Button>
        </form>

        {rows.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center">
            <p className="text-body font-semibold text-navy-900">
              {q || status ? t('members.noResult') : t('members.empty')}
            </p>
            {!q && !status && <p className="mt-2 text-app text-muted-strong">{t('members.emptyHint')}</p>}
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-app">
              <thead className="text-caption text-muted-strong">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t('member.number')}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t('member.lastName')}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t('member.type')}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t('member.phone')}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    {t('member.status')}
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    {t('member.completeness')}
                  </th>
                </tr>
              </thead>
              <tbody className="sc-stagger">
                {rows.map((m) => (
                  <tr key={m.id} className="border-t border-line transition-colors hover:bg-canvas">
                    <td className="py-1 pr-4 tabular-nums text-muted-strong">{m.member_number}</td>
                    <td className="py-1 pr-4">
                      <Link
                        href={`${base}/${m.id}`}
                        className="inline-flex min-h-11 items-center font-semibold text-navy-900 hover:underline"
                      >
                        {m.last_name} {m.first_name}
                      </Link>
                    </td>
                    <td className="py-1 pr-4">{t(`memberType.${m.member_type}`)}</td>
                    <td className="py-1 pr-4 tabular-nums">{m.phone ?? '—'}</td>
                    <td className="py-1 pr-4">{t(`memberStatus.${m.status}`)}</td>
                    <td className="py-1 tabular-nums">{m.completeness_score} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {lastPage > 1 && (
          <nav aria-label={t('members.title')} className="mt-6 flex items-center justify-between gap-4">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className={`${pill} border border-line bg-surface text-navy-900`}>
                {t('members.prev')}
              </Link>
            ) : (
              <span />
            )}
            <span className="text-app text-muted-strong tabular-nums">
              {page} / {lastPage}
            </span>
            {page < lastPage ? (
              <Link href={pageHref(page + 1)} className={`${pill} border border-line bg-surface text-navy-900`}>
                {t('members.next')}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Card>
    </div>
  );
}
