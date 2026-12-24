import type { Metadata } from 'next';
import Link from 'next/link';
import { PERMISSIONS, t, type Permission } from '@sc/shared';
import { Alert, Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { InviteForm } from '@/components/invite-form';
import { OrgSettingsForm } from '@/components/org-settings-form';
import { RoleForm } from '@/components/role-form';
import { SelectField } from '@/components/select-field';
import { deleteRoleAction, removeMemberAction, revokeInvitationAction, setMemberRoleAction } from '@/lib/org/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('settings.title') };

interface RoleRow {
  id: string;
  name: string;
  permissions: Permission[];
  is_system: boolean;
  organization_id: string | null;
}
interface MemberRow {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role_id: string;
  role_name: string;
}
interface InvitationRow {
  id: string;
  email: string;
  role_id: string;
  expires_at: string;
}

export default async function OrgSettingsPage({ params, searchParams }: PageProps<'/app/[orgId]/settings'>) {
  const { orgId } = await params;
  const welcome = (await searchParams).welcome === '1';
  const { supabase, org, userId, can } = await getOrgContext(orgId);

  const [rolesRes, membersRes, invitesRes] = await Promise.all([
    supabase
      .from('roles')
      .select('id, name, permissions, is_system, organization_id')
      .order('is_system', { ascending: false })
      .order('name')
      .returns<RoleRow[]>(),
    can('roles.read') ? supabase.rpc('list_org_members', { p_organization_id: org.id }) : null,
    can('members.write')
      ? supabase
          .from('invitations')
          .select('id, email, role_id, expires_at')
          .eq('organization_id', org.id)
          .is('accepted_at', null)
          .is('revoked_at', null)
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .returns<InvitationRow[]>()
      : null,
  ]);
  if (rolesRes.error || membersRes?.error || invitesRes?.error) throw new Error('settings.load_failed');
  const members = (membersRes?.data ?? null) as MemberRow[] | null;

  // Only roles whose permissions the user fully holds can be granted (mirrors the database guard).
  const roles = rolesRes.data.filter((r) => r.is_system || r.organization_id === org.id);
  const grantable = roles.filter((r) => r.permissions.every((p) => can(p)));
  const roleName = new Map(roles.map((r) => [r.id, r.name]));
  const dateFmt = new Intl.DateTimeFormat(org.locale, { dateStyle: 'short', timeZone: org.timezone });
  const fields = { organizationId: org.id };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h1 font-bold text-navy-900">{t('settings.title')}</h1>
      {welcome && <Alert tone="success">{t('settings.welcome')}</Alert>}
      {can('organization.write') && (
        <Link
          href={`/app/${org.id}/settings/subscription`}
          className="flex min-h-11 items-center justify-between rounded-2xl border border-line bg-surface px-5 py-4 text-app font-semibold text-navy-900 hover:border-line-strong"
        >
          {t('plan.title')} <span aria-hidden>→</span>
        </Link>
      )}

      {can('members.write') && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('settings.invitations')}</h2>
          {/* Least-privileged role first: an invitation never defaults to administrator. */}
          <InviteForm
            organizationId={org.id}
            roles={[...grantable]
              .sort((a, b) => a.permissions.length - b.permissions.length)
              .map(({ id, name }) => ({ id, name }))}
          />
          <h3 className="mt-6 mb-2 text-body font-semibold text-navy-900">{t('invite.pending')}</h3>
          {invitesRes?.data?.length ? (
            <ul className="flex flex-col gap-2">
              {invitesRes.data.map((i) => (
                <li
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-2"
                >
                  <span className="text-app text-ink">
                    {i.email} · {roleName.get(i.role_id)} · {t('invite.expires')}{' '}
                    {dateFmt.format(new Date(i.expires_at))}
                  </span>
                  <ActionForm
                    action={revokeInvitationAction}
                    fields={{ ...fields, invitationId: i.id }}
                    label={t('invite.revoke')}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-app text-muted-strong">{t('invite.none')}</p>
          )}
        </Card>
      )}

      {members && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('settings.members')}</h2>
          <ul className="flex flex-col gap-2">
            {members.map((m) => (
              <li
                key={m.user_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3"
              >
                <span className="text-app">
                  <span className="font-semibold text-ink">
                    {[m.first_name, m.last_name].filter(Boolean).join(' ') || m.email}
                  </span>{' '}
                  <span className="text-muted-strong">
                    · {m.email} · {m.role_name}
                    {m.user_id === userId && ` (${t('members.you')})`}
                  </span>
                </span>
                {can('roles.write') && m.user_id !== userId && (
                  <div className="flex flex-wrap gap-2">
                    <ActionForm
                      action={setMemberRoleAction}
                      fields={{ ...fields, userId: m.user_id }}
                      label={t('members.changeRole')}
                    >
                      <SelectField
                        id={`role-${m.user_id}`}
                        name="roleId"
                        label={t('invite.role')}
                        defaultValue={m.role_id}
                      >
                        {grantable.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </SelectField>
                    </ActionForm>
                    <ActionForm
                      action={removeMemberAction}
                      fields={{ ...fields, userId: m.user_id }}
                      label={t('members.remove')}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="rounded-2xl">
        <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('settings.organization')}</h2>
        <OrgSettingsForm
          org={org}
          editable={can('organization.write')}
          timezones={Intl.supportedValuesOf('timeZone')}
        />
      </Card>

      {can('roles.read') && (
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('settings.roles')}</h2>
          <h3 className="mb-2 text-body font-semibold text-navy-900">{t('roles.system')}</h3>
          <ul className="mb-6 flex flex-wrap gap-2">
            {roles
              .filter((r) => r.is_system)
              .map((r) => (
                <li key={r.id} className="rounded-full bg-navy-100 px-4 py-2 text-app text-navy-900">
                  {r.name} · {r.permissions.length}/{PERMISSIONS.length}
                </li>
              ))}
          </ul>
          <h3 className="mb-2 text-body font-semibold text-navy-900">{t('roles.custom')}</h3>
          {roles.some((r) => !r.is_system) ? (
            <ul className="mb-6 flex flex-col gap-2">
              {roles
                .filter((r) => !r.is_system)
                .map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-2"
                  >
                    <span className="text-app text-ink">
                      {r.name} · {r.permissions.length}/{PERMISSIONS.length}
                    </span>
                    {can('roles.write') && (
                      <ActionForm
                        action={deleteRoleAction}
                        fields={{ ...fields, roleId: r.id }}
                        label={t('roles.delete')}
                      />
                    )}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mb-6 text-app text-muted-strong">{t('roles.none')}</p>
          )}
          {can('roles.write') && <RoleForm organizationId={org.id} grantable={PERMISSIONS.filter((p) => can(p))} />}
        </Card>
      )}
    </div>
  );
}
