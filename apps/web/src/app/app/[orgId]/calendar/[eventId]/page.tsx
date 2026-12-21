import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ATTENDANCE_RESPONSES, convocationLink, t, uuidSchema } from '@sc/shared';
import { Alert, Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { PrintButton } from '@/components/print-button';
import { SimpleForm } from '@/components/simple-form';
import { cancelEventAction, conveneTeamAction, saveAttendanceAction } from '@/lib/activities/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('event.sheet') };

interface EventRow {
  id: string;
  title: string;
  type: string;
  starts_at: string;
  ends_at: string;
  status: string;
  notes: string | null;
  team_id: string | null;
  teams: { name: string } | null;
  venues: { name: string; address: string | null } | null;
}
interface Attendance {
  id: string;
  response: string;
  attended: boolean | null;
  members: { first_name: string; last_name: string } | null;
}

export default async function EventPage({ params }: PageProps<'/app/[orgId]/calendar/[eventId]'>) {
  const { orgId, eventId } = await params;
  if (!uuidSchema.safeParse(eventId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);

  const { data: ev, error } = await supabase
    .from('events')
    .select('id, title, type, starts_at, ends_at, status, notes, team_id, teams(name), venues(name, address)')
    .eq('id', eventId)
    .eq('organization_id', org.id)
    .maybeSingle<EventRow>();
  if (error) throw new Error('event.load_failed');
  if (!ev) notFound();

  const { data: sheet } = can('teams.read')
    ? await supabase
        .from('event_attendances')
        .select('id, response, attended, members(first_name, last_name)')
        .eq('event_id', ev.id)
        .returns<Attendance[]>()
    : { data: [] as Attendance[] };
  const rows = [...(sheet ?? [])].sort((a, b) =>
    (a.members?.last_name ?? '').localeCompare(b.members?.last_name ?? ''),
  );

  const canWrite = can('teams.write');
  const when = new Intl.DateTimeFormat(org.locale, {
    timeZone: org.timezone,
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(ev.starts_at));
  const end = new Intl.DateTimeFormat(org.locale, { timeZone: org.timezone, timeStyle: 'short' }).format(
    new Date(ev.ends_at),
  );
  const share = [
    `${t(`eventType.${ev.type}`)} : ${ev.title}`,
    ev.teams?.name,
    `${when} – ${end}`,
    ev.venues && `${ev.venues.name}${ev.venues.address ? `, ${ev.venues.address}` : ''}`,
    ev.notes,
  ]
    .filter(Boolean)
    .join('\n');
  const present = rows.filter((r) => r.attended).length;
  const fields = { organizationId: org.id, eventId: ev.id };

  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card className="rounded-2xl p-8">
        <Link
          href={`/app/${org.id}/calendar?month=${new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date(ev.starts_at)).slice(0, 7)}`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline print:hidden"
        >
          ← {t('event.back')}
        </Link>
        <p className="text-caption text-muted-strong">
          {t(`eventType.${ev.type}`)}
          {ev.teams && ` · ${ev.teams.name}`}
        </p>
        <h1
          className={`font-heading text-h1 font-light tracking-tight text-navy-900 ${ev.status === 'cancelled' ? 'line-through' : ''}`}
        >
          {ev.title}
        </h1>
        <p className="mt-2 text-body text-ink first-letter:uppercase">
          {when} – {end}
        </p>
        {ev.venues && (
          <p className="text-body text-muted-strong">
            {ev.venues.name}
            {ev.venues.address && `, ${ev.venues.address}`}
          </p>
        )}
        {ev.notes && <p className="mt-2 text-app text-muted-strong">{ev.notes}</p>}
        {ev.status === 'cancelled' && (
          <div className="mt-4">
            <Alert tone="error">{t('event.cancelled')}</Alert>
          </div>
        )}
        {canWrite && ev.status !== 'cancelled' && (
          <div className="mt-6 flex flex-wrap gap-3 print:hidden">
            {ev.team_id ? (
              <ActionForm action={conveneTeamAction} fields={fields} label={t('event.convene')} variant="dark" />
            ) : (
              <p className="text-app text-muted-strong">{t('event.noTeamToConvene')}</p>
            )}
            <a
              href={convocationLink(share)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-6 text-app font-semibold text-navy-900"
            >
              {t('event.whatsapp')}
            </a>
            <ActionForm action={cancelEventAction} fields={fields} label={t('event.cancel')} />
          </div>
        )}
      </Card>

      {can('teams.read') && (
        <Card className="rounded-2xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3 font-bold text-navy-900">
              {t('event.sheet')}{' '}
              {rows.length > 0 && (
                <span className="text-app font-normal text-muted-strong">
                  · {present} {t('event.summary')} {rows.length}
                </span>
              )}
            </h2>
            {rows.length > 0 && <PrintButton label={t('event.print')} />}
          </div>
          {rows.length === 0 ? (
            <p className="text-app text-muted-strong">{t('event.sheetEmpty')}</p>
          ) : (
            <SimpleForm
              action={saveAttendanceAction}
              fields={fields}
              submit={t('event.saveSheet')}
              className="flex flex-col gap-4"
            >
              <fieldset disabled={!canWrite} className="overflow-x-auto">
                <table className="w-full text-left text-app">
                  <thead className="text-caption text-muted-strong">
                    <tr>
                      <th scope="col" className="py-2 pr-4 font-medium">
                        {t('team.member')}
                      </th>
                      <th scope="col" className="py-2 pr-4 font-medium">
                        {t('event.response')}
                      </th>
                      <th scope="col" className="py-2 font-medium">
                        {t('event.attended')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const name = `${r.members?.last_name} ${r.members?.first_name}`;
                      return (
                        <tr key={r.id} className="border-t border-line">
                          <td className="py-1 pr-4 font-semibold text-navy-900">
                            <input type="hidden" name="attendanceId" value={r.id} />
                            {name}
                          </td>
                          <td className="py-1 pr-4">
                            <select
                              name={`response-${r.id}`}
                              defaultValue={r.response}
                              aria-label={`${t('event.response')} : ${name}`}
                              className="min-h-11 rounded-full border border-line bg-surface px-4 text-app text-ink"
                            >
                              {ATTENDANCE_RESPONSES.map((v) => (
                                <option key={v} value={v}>
                                  {t(`response.${v}`)}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1">
                            <label className="inline-flex min-h-11 min-w-11 items-center justify-center">
                              <input
                                type="checkbox"
                                name={`attended-${r.id}`}
                                defaultChecked={r.attended === true}
                                className="size-5 accent-navy-900"
                              />
                              <span className="sr-only">{`${t('event.attended')} : ${name}`}</span>
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </fieldset>
            </SimpleForm>
          )}
        </Card>
      )}
    </div>
  );
}
