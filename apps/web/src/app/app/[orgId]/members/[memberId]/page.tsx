import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Alert, Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { ConsentList } from '@/components/consent-list';
import { MemberForm, type MemberValues } from '@/components/member-form';
import { deleteMemberAction } from '@/lib/members/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('members.title') };

interface MemberRow extends MemberValues {
  member_number: string;
  completeness_score: number;
  member_guardians: {
    id: string;
    full_name: string;
    relationship: string;
    phone: string;
    consent_given_at: string | null;
  }[];
  licenses: {
    id: string;
    license_number: string;
    category: string;
    valid_until: string;
    seasons: { label: string } | null;
  }[];
}

const dmy = (iso: string) => iso.split('-').reverse().join('/');

export default async function MemberPage({ params, searchParams }: PageProps<'/app/[orgId]/members/[memberId]'>) {
  const { orgId, memberId } = await params;
  const created = (await searchParams).created === '1';
  if (!uuidSchema.safeParse(memberId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('members.read')) notFound();

  const { data: m, error } = await supabase
    .from('members')
    .select(
      'id, member_number, first_name, last_name, gender, birth_date, phone, email, address, member_type, status, joined_on, completeness_score, member_guardians!member_guardians_member_id_organization_id_fkey(id, full_name, relationship, phone, consent_given_at), licenses(id, license_number, category, valid_until, seasons(label))',
    )
    .eq('id', memberId)
    .eq('organization_id', org.id)
    .maybeSingle<MemberRow>();
  if (error) throw new Error('member.load_failed');
  if (!m) notFound();
  const { data: consents, error: consentError } = await supabase
    .from('data_consents')
    .select('purpose, granted_at')
    .eq('member_id', m.id)
    .is('revoked_at', null);
  if (consentError) throw new Error('member.consents_failed');
  const editable = can('members.write');

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8 sm:p-10">
        <Link
          href={`/app/${org.id}/members`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('member.back')}
        </Link>
        <p className="mt-2 text-caption text-muted-strong tabular-nums">
          {m.member_number} · {t('member.completeness')} {m.completeness_score} %
        </p>
        <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900">
          {m.first_name} {m.last_name}
        </h1>
        {created && (
          <div className="mb-6">
            <Alert tone="success">{t('member.saved')}</Alert>
          </div>
        )}
        <MemberForm orgId={org.id} member={m} editable={editable} />
      </Card>
      <div className="flex flex-col gap-6">
        <Card className="rounded-2xl">
          <h2 className="text-h3 font-bold text-navy-900">{t('member.guardians')}</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {m.member_guardians.map((g) => (
              <li key={g.id} className="rounded-xl border border-line p-4 text-app">
                <p className="font-semibold text-navy-900">{g.full_name}</p>
                <p className="text-muted-strong">
                  {g.relationship} · <span className="tabular-nums">{g.phone}</span>
                </p>
              </li>
            ))}
            {m.member_guardians.length === 0 && <li className="text-app text-muted-strong">—</li>}
          </ul>
        </Card>
        <Card className="rounded-2xl">
          <h2 className="text-h3 font-bold text-navy-900">{t('member.licenses')}</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {m.licenses.map((l) => (
              <li key={l.id} className="rounded-xl border border-line p-4 text-app">
                <p className="font-semibold text-navy-900">
                  {l.license_number} · {l.category}
                </p>
                <p className="text-muted-strong">
                  {l.seasons?.label} · {dmy(l.valid_until)}
                </p>
              </li>
            ))}
            {m.licenses.length === 0 && <li className="text-app text-muted-strong">{t('member.noLicense')}</li>}
          </ul>
        </Card>
        <Card className="rounded-2xl">
          <h2 className="text-h3 font-bold text-navy-900">{t('consent.title')}</h2>
          {editable && <p className="mt-1 text-caption text-muted-strong">{t('consent.writtenHint')}</p>}
          <div className="mt-4">
            <ConsentList
              memberId={m.id}
              organizationId={org.id}
              active={Object.fromEntries(consents.map((c) => [c.purpose, c.granted_at]))}
              editable={editable}
            />
          </div>
        </Card>
        {editable && (
          <ActionForm
            action={deleteMemberAction}
            fields={{ organizationId: org.id, memberId: m.id }}
            label={t('member.delete')}
          >
            <label className="flex min-h-11 items-center gap-3 text-app text-ink">
              <input type="checkbox" name="confirm" required className="size-5 accent-navy-900" />
              {t('member.deleteConfirm')}
            </label>
          </ActionForm>
        )}
      </div>
    </div>
  );
}
