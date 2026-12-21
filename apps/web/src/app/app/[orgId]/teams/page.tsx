import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TEAM_GENDERS, t } from '@sc/shared';
import { Alert, Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createSeasonAction, createTeamAction, setCurrentSeasonAction } from '@/lib/activities/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('teams.title') };

interface Season {
  id: string;
  label: string;
  starts_on: string;
  ends_on: string;
  is_current: boolean;
}
interface Team {
  id: string;
  name: string;
  category: string;
  gender: string | null;
  disciplines: { name: string } | null;
  team_members: { count: number }[];
}

const dmy = (iso: string) => iso.split('-').reverse().join('/');

export default async function TeamsPage({ params, searchParams }: PageProps<'/app/[orgId]/teams'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('teams.read')) notFound();

  const [seasonsRes, disciplinesRes] = await Promise.all([
    supabase
      .from('seasons')
      .select('id, label, starts_on, ends_on, is_current')
      .eq('organization_id', org.id)
      .order('starts_on', { ascending: false })
      .returns<Season[]>(),
    supabase
      .from('organization_disciplines')
      .select('disciplines(id, name)')
      .eq('organization_id', org.id)
      .returns<{ disciplines: { id: string; name: string } | null }[]>(),
  ]);
  if (seasonsRes.error || disciplinesRes.error) throw new Error('teams.load_failed');
  const seasons = seasonsRes.data;
  const season = seasons.find((s) => s.id === sp.season) ?? seasons.find((s) => s.is_current) ?? seasons[0];

  let teams: Team[] = [];
  if (season) {
    const { data, error } = await supabase
      .from('teams')
      .select('id, name, category, gender, disciplines(name), team_members(count)')
      .eq('season_id', season.id)
      .is('team_members.left_on', null)
      .order('name')
      .returns<Team[]>();
    if (error) throw new Error('teams.load_failed');
    teams = data;
  }
  const base = `/app/${org.id}/teams`;
  const canWrite = can('teams.write');
  const disciplines = disciplinesRes.data.flatMap((d) => (d.disciplines ? [d.disciplines] : []));

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-6">
        <Card className="rounded-2xl p-8">
          <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
            {t('teams.title')}
          </h1>
          {seasons.length > 0 && (
            <nav aria-label={t('season.title')} className="mt-6 flex flex-wrap gap-2">
              {seasons.map((s) => (
                <Link
                  key={s.id}
                  href={`${base}?season=${s.id}`}
                  aria-current={s.id === season?.id ? 'page' : undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 text-app font-semibold text-navy-900 transition-transform active:scale-95 aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
                >
                  {s.label}
                  {s.is_current && <span aria-label={t('season.current')}>★</span>}
                </Link>
              ))}
            </nav>
          )}
        </Card>

        {!canWrite && <Alert tone="info">{t('teams.readOnly')}</Alert>}
        {!season ? (
          <Card className="rounded-2xl text-center">
            <p className="text-body font-semibold text-navy-900">{t('season.none')}</p>
          </Card>
        ) : teams.length === 0 ? (
          <Card className="rounded-2xl text-center">
            <p className="text-body font-semibold text-navy-900">{t('teams.empty')}</p>
          </Card>
        ) : (
          <ul className="sc-stagger grid gap-4 sm:grid-cols-2">
            {teams.map((tm) => (
              <li key={tm.id}>
                <Link
                  href={`${base}/${tm.id}`}
                  className="block h-full rounded-2xl border border-glass-line bg-glass p-6 shadow-float backdrop-blur-md transition-transform duration-(--duration-base) ease-(--ease-spring) hover:-translate-y-1"
                >
                  <p className="text-caption text-muted-strong">
                    {tm.disciplines?.name} · {tm.category}
                    {tm.gender && ` · ${t(`teamGender.${tm.gender}`)}`}
                  </p>
                  <p className="mt-2 font-heading text-h3 font-bold text-navy-900">{tm.name}</p>
                  <p className="mt-4 text-app text-muted-strong">
                    <span className="font-heading text-h2 font-bold text-navy-900">
                      {tm.team_members[0]?.count ?? 0}
                    </span>{' '}
                    {t('teams.players')}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-6">
        {canWrite && season && (
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('teams.new')}</h2>
            <SimpleForm
              action={createTeamAction}
              fields={{ organizationId: org.id, seasonId: season.id }}
              submit={t('teams.create')}
              className="grid gap-4"
            >
              <TextField id="t-name" name="name" required label={t('team.name')} />
              <TextField id="t-cat" name="category" required label={t('team.category')} placeholder="U17, Seniors…" />
              <SelectField id="t-disc" name="disciplineId" label={t('team.discipline')}>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </SelectField>
              <SelectField id="t-gender" name="gender" label={t('team.gender')} defaultValue="">
                <option value="">{t('teamGender.none')}</option>
                {TEAM_GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {t(`teamGender.${g}`)}
                  </option>
                ))}
              </SelectField>
            </SimpleForm>
          </Card>
        )}

        <Card className="rounded-2xl">
          <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('season.title')}</h2>
          <ul className="mb-6 flex flex-col gap-2">
            {seasons.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
              >
                <span>
                  <span className="font-semibold text-navy-900">{s.label}</span>{' '}
                  <span className="text-muted-strong tabular-nums">
                    {dmy(s.starts_on)} – {dmy(s.ends_on)}
                  </span>
                </span>
                {s.is_current ? (
                  <span className="rounded-full bg-navy-100 px-3 py-1 text-caption text-navy-900">
                    {t('season.current')}
                  </span>
                ) : (
                  can('members.write') && (
                    <ActionForm
                      action={setCurrentSeasonAction}
                      fields={{ organizationId: org.id, seasonId: s.id }}
                      label={t('season.makeCurrent')}
                    />
                  )
                )}
              </li>
            ))}
          </ul>
          {can('members.write') && (
            <SimpleForm
              action={createSeasonAction}
              fields={{ organizationId: org.id }}
              submit={t('season.create')}
              variant="dark"
            >
              <TextField
                id="s-label"
                name="label"
                required
                label={t('season.label')}
                placeholder="2026-2027"
                className="sm:col-span-2"
              />
              <TextField id="s-start" name="startsOn" type="date" required label={t('season.startsOn')} />
              <TextField id="s-end" name="endsOn" type="date" required label={t('season.endsOn')} />
            </SimpleForm>
          )}
        </Card>
      </div>
    </div>
  );
}
