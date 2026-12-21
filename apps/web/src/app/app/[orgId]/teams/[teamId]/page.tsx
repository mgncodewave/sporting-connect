import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TEAM_ROLES, t, uuidSchema } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { addTeamMemberAction, removeTeamMemberAction } from '@/lib/activities/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('teams.title') };

interface TeamRow {
  id: string;
  name: string;
  category: string;
  disciplines: { name: string } | null;
  seasons: { label: string } | null;
  team_members: {
    id: string;
    role: string;
    jersey_number: number | null;
    members: { id: string; first_name: string; last_name: string } | null;
  }[];
}

export default async function TeamPage({ params }: PageProps<'/app/[orgId]/teams/[teamId]'>) {
  const { orgId, teamId } = await params;
  if (!uuidSchema.safeParse(teamId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('teams.read')) notFound();

  const { data: team, error } = await supabase
    .from('teams')
    .select(
      'id, name, category, disciplines(name), seasons(label), team_members(id, role, jersey_number, members(id, first_name, last_name))',
    )
    .eq('id', teamId)
    .eq('organization_id', org.id)
    .is('team_members.left_on', null)
    .maybeSingle<TeamRow>();
  if (error) throw new Error('team.load_failed');
  if (!team) notFound();

  const canWrite = can('teams.write');
  const inTeam = new Set(team.team_members.map((m) => m.members?.id));
  const [candidates, upcoming] = await Promise.all([
    canWrite && can('members.read')
      ? supabase
          .from('members')
          .select('id, first_name, last_name')
          .eq('organization_id', org.id)
          .eq('status', 'active')
          .order('last_name')
          .limit(1000)
      : null,
    supabase
      .from('events')
      .select('id, title, starts_at, status')
      .eq('team_id', team.id)
      .gte('starts_at', new Date().toISOString())
      .order('starts_at')
      .limit(5),
  ]);
  const fmt = new Intl.DateTimeFormat(org.locale, {
    timeZone: org.timezone,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const roster = [...team.team_members].sort((a, b) =>
    (a.members?.last_name ?? '').localeCompare(b.members?.last_name ?? ''),
  );

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <Link
          href={`/app/${org.id}/teams`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('team.back')}
        </Link>
        <p className="text-caption text-muted-strong">
          {team.seasons?.label} · {team.disciplines?.name} · {team.category}
        </p>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{team.name}</h1>
        <h2 className="mt-8 text-h3 font-bold text-navy-900">
          {t('team.roster')} ({roster.length})
        </h2>
        {roster.length === 0 ? (
          <p className="mt-4 text-app text-muted-strong">{t('team.rosterEmpty')}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {roster.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-navy-900 font-heading font-bold text-surface tabular-nums">
                    {r.jersey_number ?? '–'}
                  </span>
                  <span>
                    <span className="font-semibold text-navy-900">
                      {r.members?.last_name} {r.members?.first_name}
                    </span>
                    <span className="block text-caption text-muted-strong">{t(`teamRole.${r.role}`)}</span>
                  </span>
                </span>
                {canWrite && (
                  <ActionForm
                    action={removeTeamMemberAction}
                    fields={{ organizationId: org.id, teamId: team.id, teamMemberId: r.id }}
                    label={t('team.remove')}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex flex-col gap-6">
        {candidates?.data && (
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('team.addMember')}</h2>
            <SimpleForm
              action={addTeamMemberAction}
              fields={{ organizationId: org.id, teamId: team.id }}
              submit={t('team.addMember')}
              className="grid gap-4"
            >
              <SelectField id="tm-member" name="memberId" label={t('team.member')}>
                {candidates.data
                  .filter((m) => !inTeam.has(m.id))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.last_name} {m.first_name}
                    </option>
                  ))}
              </SelectField>
              <SelectField id="tm-role" name="role" label={t('team.role')}>
                {TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`teamRole.${r}`)}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="tm-jersey"
                name="jerseyNumber"
                type="number"
                inputMode="numeric"
                min={0}
                max={999}
                label={t('team.jersey')}
              />
            </SimpleForm>
          </Card>
        )}
        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('team.upcoming')}</h2>
          <ul className="flex flex-col gap-2">
            {(upcoming.data ?? []).map((e) => (
              <li key={e.id}>
                <Link
                  href={`/app/${org.id}/calendar/${e.id}`}
                  className="flex min-h-11 flex-col justify-center rounded-xl border border-line px-4 py-2 text-app hover:bg-canvas"
                >
                  <span className={`font-semibold text-navy-900 ${e.status === 'cancelled' ? 'line-through' : ''}`}>
                    {e.title}
                  </span>
                  <span className="text-caption text-muted-strong">{fmt.format(new Date(e.starts_at))}</span>
                </Link>
              </li>
            ))}
            {!upcoming.data?.length && <li className="text-app text-muted-strong">{t('calendar.empty')}</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
