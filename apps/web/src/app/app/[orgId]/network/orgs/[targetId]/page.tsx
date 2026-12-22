import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SimpleForm } from '@/components/simple-form';
import { requestConnectionAction } from '@/lib/network/actions';
import type { ConnectionRow, ProfileRow } from '@/lib/network/types';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('network.directory') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M08-02 public profile (public fields only) and M08-03 connection request. */
export default async function OrgProfilePage({ params }: PageProps<'/app/[orgId]/network/orgs/[targetId]'>) {
  const { orgId, targetId } = await params;
  if (!uuidSchema.safeParse(targetId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);
  const [profile, connections, disciplines] = await Promise.all([
    supabase.rpc('get_org_profile', { p_org: targetId }).maybeSingle<ProfileRow>(),
    supabase.rpc('list_connections', { p_org: org.id }),
    supabase.from('disciplines').select('code, name'),
  ]);
  if (profile.error || connections.error || disciplines.error) throw new Error('network.load_failed');
  const connRows = (connections.data ?? []) as ConnectionRow[]; // untyped client: rows of the S6 function
  const p = profile.data;
  if (!p) notFound();
  const dname = new Map(disciplines.data.map((d) => [d.code, d.name]));
  const existing = connRows.find((c) => c.other_org_id === p.id);

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <Link
          href={`/app/${org.id}/network`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('network.back')}
        </Link>
        <p className="text-caption text-muted-strong">
          {t(`org.type.${p.type}`)} · {[p.city, p.country_name].filter(Boolean).join(', ')}
        </p>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{p.name}</h1>
        {p.disciplines.length > 0 && (
          <p className="mt-2 text-app text-ink">{p.disciplines.map((d) => dname.get(d) ?? d).join(', ')}</p>
        )}
        {p.description && <p className="mt-4 whitespace-pre-line text-body text-ink">{p.description}</p>}
        <dl className="mt-6 grid gap-2 text-app">
          {p.founded_on && (
            <div>
              <dt className="inline text-muted-strong">{t('network.founded')} </dt>
              <dd className="inline">{dmy(p.founded_on)}</dd>
            </div>
          )}
          {(p.email || p.phone) && (
            <div>
              <dt className="inline text-muted-strong">{t('network.contact')} : </dt>
              <dd className="inline">
                {p.email && (
                  <a href={`mailto:${p.email}`} className="text-link underline">
                    {p.email}
                  </a>
                )}
                {p.email && p.phone && ' · '}
                {p.phone && (
                  <a href={`tel:${p.phone}`} className="text-link underline">
                    {p.phone}
                  </a>
                )}
              </dd>
            </div>
          )}
        </dl>
      </Card>

      {p.id !== org.id && can('network.write') && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('network.request')}</h2>
          {existing ? (
            <p className="text-app text-muted-strong">
              {existing.status === 'accepted'
                ? t('network.accepted')
                : existing.status === 'declined'
                  ? t('network.declined')
                  : t(existing.outgoing ? 'network.outgoing' : 'network.incoming')}
            </p>
          ) : (
            <SimpleForm
              action={requestConnectionAction}
              fields={{ organizationId: org.id, targetId: p.id }}
              submit={t('network.request')}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              <TextField id="c-msg" name="message" label={t('network.requestMessage')} maxLength={500} />
            </SimpleForm>
          )}
        </Card>
      )}
    </div>
  );
}
