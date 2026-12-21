import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EVENT_TYPES, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createEventAction } from '@/lib/activities/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('event.new') };

export default async function NewEventPage({ params, searchParams }: PageProps<'/app/[orgId]/calendar/new'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('teams.write')) notFound();
  const [teams, venues] = await Promise.all([
    supabase
      .from('teams')
      .select('id, name, seasons!inner(is_current)')
      .eq('organization_id', org.id)
      .eq('seasons.is_current', true)
      .order('name'),
    supabase.from('venues').select('id, name').eq('organization_id', org.id).order('name'),
  ]);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());

  return (
    <Card className="rounded-2xl p-8 sm:p-10">
      <Link
        href={`/app/${org.id}/calendar`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline"
      >
        ← {t('event.back')}
      </Link>
      <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900">{t('event.new')}</h1>
      <SimpleForm action={createEventAction} fields={{ organizationId: org.id }} submit={t('event.create')}>
        <TextField id="e-title" name="title" required label={t('event.title')} className="sm:col-span-2" />
        <SelectField id="e-type" name="type" label={t('event.type')}>
          {EVENT_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`eventType.${v}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="e-team"
          name="teamId"
          label={t('event.team')}
          defaultValue={typeof sp.team === 'string' ? sp.team : ''}
        >
          <option value="">{t('event.noTeam')}</option>
          {(teams.data ?? []).map((tm) => (
            <option key={tm.id} value={tm.id}>
              {tm.name}
            </option>
          ))}
        </SelectField>
        <SelectField id="e-venue" name="venueId" label={t('event.venue')} defaultValue="">
          <option value="">{t('event.noVenue')}</option>
          {(venues.data ?? []).map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </SelectField>
        <TextField id="e-newvenue" name="newVenue" label={t('event.newVenue')} />
        <TextField id="e-date" name="date" type="date" required defaultValue={today} label={t('event.date')} />
        <TextField
          id="e-time"
          name="startTime"
          type="time"
          required
          defaultValue="17:00"
          label={t('event.startTime')}
          hint={`${t('event.timezone')} : ${org.timezone}`}
        />
        <TextField
          id="e-duration"
          name="durationMin"
          type="number"
          inputMode="numeric"
          min={15}
          max={720}
          required
          defaultValue="90"
          label={t('event.duration')}
        />
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="mb-2 text-app font-medium text-ink">{t('event.repeat')}</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <label
                key={d}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-app has-[:checked]:border-navy-900 has-[:checked]:bg-navy-900 has-[:checked]:text-surface has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange"
              >
                <input type="checkbox" name="weekdays" value={d} className="sr-only" />
                {t(`weekday.${d}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField id="e-until" name="repeatUntil" type="date" label={t('event.repeatUntil')} />
        <TextField id="e-notes" name="notes" label={t('event.notes')} />
      </SimpleForm>
    </Card>
  );
}
