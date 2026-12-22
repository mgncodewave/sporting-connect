import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { respondConnectionAction } from '@/lib/network/actions';
import type { ConnectionRow, DirectoryRow } from '@/lib/network/types';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('network.directory') };

const TYPES = ['club', 'association', 'league', 'federation'] as const;
type OrgType = (typeof TYPES)[number];
const str = (v: unknown, max: number) =>
  typeof v === 'string'
    ? v
        .replace(/[^\p{L}\p{N} '-]/gu, '')
        .trim()
        .slice(0, max)
    : '';

/** M08-01 directory and M08-03 connections. */
export default async function NetworkPage({ params, searchParams }: PageProps<'/app/[orgId]/network'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  const q = str(sp.q, 60);
  const city = str(sp.city, 80);
  const country = typeof sp.country === 'string' && /^[A-Z]{2}$/.test(sp.country) ? sp.country : '';
  const discipline =
    typeof sp.discipline === 'string' && /^[a-z][a-z0-9_]{1,49}$/.test(sp.discipline) ? sp.discipline : '';
  const type = TYPES.includes(sp.type as OrgType) ? (sp.type as OrgType) : undefined;

  const [dir, connections, countries, disciplines] = await Promise.all([
    supabase.rpc('search_directory', {
      p_q: q || undefined,
      p_city: city || undefined,
      p_country: country || undefined,
      p_discipline: discipline || undefined,
      p_type: type,
    }),
    supabase.rpc('list_connections', { p_org: org.id }),
    supabase.from('countries').select('code, name').order('name'),
    supabase.from('disciplines').select('code, name').order('name'),
  ]);
  if (dir.error || connections.error || countries.error || disciplines.error) throw new Error('network.load_failed');
  const dirRows = (dir.data ?? []) as DirectoryRow[]; // untyped client: rows of the S6 function
  const connRows = (connections.data ?? []) as ConnectionRow[]; // untyped client: rows of the S6 function
  const dname = new Map(disciplines.data.map((d) => [d.code, d.name]));
  const results = dirRows.filter((o) => o.id !== org.id);
  const base = `/app/${org.id}/network`;
  const canWrite = can('network.write');

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-6">
        <Card className="rounded-2xl p-8">
          <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
            {t('network.directory')}
          </h1>
          <form className="mt-6 grid gap-4 sm:grid-cols-2" role="search">
            <TextField id="n-q" name="q" type="search" defaultValue={q} label={t('network.search')} />
            <TextField id="n-city" name="city" defaultValue={city} label={t('network.city')} />
            <SelectField id="n-country" name="country" defaultValue={country} label={t('network.country')}>
              <option value="">{t('network.any')}</option>
              {countries.data.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <SelectField id="n-disc" name="discipline" defaultValue={discipline} label={t('network.discipline')}>
              <option value="">{t('network.any')}</option>
              {disciplines.data.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.name}
                </option>
              ))}
            </SelectField>
            <SelectField id="n-type" name="type" defaultValue={type ?? ''} label={t('network.type')}>
              <option value="">{t('network.any')}</option>
              {TYPES.map((v) => (
                <option key={v} value={v}>
                  {t(`org.type.${v}`)}
                </option>
              ))}
            </SelectField>
            <div className="flex items-end">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center rounded-full bg-navy-900 px-6 font-semibold text-surface active:scale-95"
              >
                {t('network.filter')}
              </button>
            </div>
          </form>
        </Card>
        <Card className="rounded-2xl">
          {results.length === 0 ? (
            <p className="text-app text-muted-strong">{t('network.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {results.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`${base}/orgs/${o.id}`}
                    className="flex min-h-11 flex-col rounded-xl border border-line p-3 text-app hover:bg-canvas"
                  >
                    <span className="font-semibold text-navy-900">{o.name}</span>
                    <span className="text-caption text-muted-strong">
                      {t(`org.type.${o.type}`)} · {[o.city, o.country_name].filter(Boolean).join(', ')}
                      {o.disciplines.length > 0 && ` · ${o.disciplines.map((d) => dname.get(d) ?? d).join(', ')}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="rounded-2xl">
        <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('network.connections')}</h2>
        {connRows.length === 0 ? (
          <p className="text-app text-muted-strong">{t('network.noConnections')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {connRows.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 text-app">
                <span className="font-semibold text-navy-900">{c.other_name}</span>
                <span className="text-caption text-muted-strong">
                  {c.status === 'pending'
                    ? t(c.outgoing ? 'network.outgoing' : 'network.incoming')
                    : t(c.status === 'accepted' ? 'network.accepted' : 'network.declined')}
                </span>
                {c.message && <p className="text-caption text-ink">« {c.message} »</p>}
                {c.status === 'pending' && !c.outgoing && canWrite && (
                  <div className="flex flex-wrap gap-2">
                    <ActionForm
                      action={respondConnectionAction}
                      fields={{ organizationId: org.id, connectionId: c.id, decision: 'accept' }}
                      label={t('network.accept')}
                      variant="dark"
                    />
                    <ActionForm
                      action={respondConnectionAction}
                      fields={{ organizationId: org.id, connectionId: c.id, decision: 'decline' }}
                      label={t('network.decline')}
                    />
                  </div>
                )}
                {c.status === 'accepted' && canWrite && (
                  <Link
                    href={`${base}/connections/${c.id}`}
                    className="inline-flex min-h-11 items-center text-link underline"
                  >
                    {t('network.openConversation')}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
