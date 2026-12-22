'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  ATTENDANCE_RESPONSES,
  MAX_OCCURRENCES,
  eventOccurrences,
  eventSchema,
  seasonSchema,
  teamMemberSchema,
  teamSchema,
  uuidSchema,
  venueSchema,
  type MessageKey,
} from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId };
}

function ids(form: FormData, ...names: string[]): string[] | null {
  const values = names.map((n) => field(form, n));
  return values.every((v) => uuidSchema.safeParse(v).success) ? values : null;
}

const uniqueKey = (code: string | undefined, key: MessageKey, scope: string) =>
  code === '23505' ? key : dbErrorKey({ code }, scope);

/** M04-01 */
export async function createSeasonAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId] = ids(form, 'organizationId') ?? [];
  if (!orgId) return { error: 'error.generic' };
  const parsed = seasonSchema.safeParse({
    label: field(form, 'label'),
    starts_on: field(form, 'startsOn'),
    ends_on: field(form, 'endsOn'),
  });
  if (!parsed.success) {
    return {
      fieldErrors: toFieldErrors(
        parsed.error.issues.map((i) => ({
          ...i,
          path: [{ starts_on: 'startsOn', ends_on: 'endsOn' }[String(i.path[0])] ?? i.path[0]!],
        })),
      ),
    };
  }
  const { supabase } = await requireUser();
  const { error } = await supabase.from('seasons').insert({ organization_id: orgId, ...parsed.data });
  if (error) return { error: uniqueKey(error.code, 'season.duplicate', 'create_season') };
  revalidatePath(`/app/${orgId}/teams`);
  return { success: 'season.created' };
}

export async function setCurrentSeasonAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, seasonId] = ids(form, 'organizationId', 'seasonId') ?? [];
  if (!orgId || !seasonId) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('set_current_season', { p_season_id: seasonId });
  if (error) return { error: dbErrorKey(error, 'set_current_season') };
  revalidatePath(`/app/${orgId}/teams`);
  return {};
}

/** M04-02 */
export async function createTeamAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId] = ids(form, 'organizationId') ?? [];
  if (!orgId) return { error: 'error.generic' };
  const parsed = teamSchema.safeParse({
    season_id: field(form, 'seasonId'),
    discipline_id: field(form, 'disciplineId'),
    name: field(form, 'name'),
    category: field(form, 'category'),
    gender: field(form, 'gender'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('teams')
    .insert({ organization_id: orgId, ...parsed.data })
    .select('id')
    .single();
  if (error) return { error: uniqueKey(error.code, 'team.duplicate', 'create_team') };
  redirect(`/app/${orgId}/teams/${data.id}`);
}

/** M04-03 */
export async function addTeamMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, teamId] = ids(form, 'organizationId', 'teamId') ?? [];
  if (!orgId || !teamId) return { error: 'error.generic' };
  const parsed = teamMemberSchema.safeParse({
    member_id: field(form, 'memberId'),
    role: field(form, 'role') || undefined,
    jersey_number: field(form, 'jerseyNumber'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from('team_members')
    .insert({ organization_id: orgId, team_id: teamId, ...parsed.data });
  if (error) return { error: uniqueKey(error.code, 'team.alreadyIn', 'add_team_member') };
  revalidatePath(`/app/${orgId}/teams/${teamId}`);
  return {};
}

export async function removeTeamMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, teamId, rowId] = ids(form, 'organizationId', 'teamId', 'teamMemberId') ?? [];
  if (!orgId || !teamId || !rowId) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  // History is kept: leaving the team closes the assignment instead of deleting it.
  const { data, error } = await supabase
    .from('team_members')
    .update({ left_on: new Date().toISOString().slice(0, 10) })
    .eq('id', rowId)
    .eq('team_id', teamId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'remove_team_member') };
  if (!data.length) return { error: 'error.forbidden' };
  revalidatePath(`/app/${orgId}/teams/${teamId}`);
  return {};
}

/** M04-04: one session or a weekly series, created in a single insert (all or nothing). */
export async function createEventAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId] = ids(form, 'organizationId') ?? [];
  if (!orgId) return { error: 'error.generic' };
  const parsed = eventSchema.safeParse({
    team_id: field(form, 'teamId'),
    venue_id: field(form, 'venueId'),
    type: field(form, 'type') || undefined,
    title: field(form, 'title'),
    date: field(form, 'date'),
    start_time: field(form, 'startTime'),
    duration_min: field(form, 'durationMin'),
    weekdays: form.getAll('weekdays').filter((v) => typeof v === 'string'),
    repeat_until: field(form, 'repeatUntil'),
    notes: field(form, 'notes'),
  });
  if (!parsed.success) {
    const names: Record<string, string> = {
      start_time: 'startTime',
      duration_min: 'durationMin',
      repeat_until: 'repeatUntil',
    };
    return {
      fieldErrors: toFieldErrors(
        parsed.error.issues.map((i) => ({ ...i, path: [names[String(i.path[0])] ?? i.path[0]!] })),
      ),
    };
  }
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`event-create:${userId}`, 60)) return { error: 'error.rateLimited' };

  // The club's time zone comes from the database (RLS), never from the form.
  const { data: org } = await supabase.from('organizations').select('timezone').eq('id', orgId).maybeSingle();
  if (!org) return { error: 'error.forbidden' };
  const e = parsed.data;

  let venueId = e.venue_id;
  const newVenue = field(form, 'newVenue').trim();
  if (!venueId && newVenue) {
    const v = venueSchema.safeParse({ name: newVenue });
    if (!v.success) return { fieldErrors: { newVenue: 'venue.nameRequired' } };
    // Reuse a venue of the same name (no upsert: it would need UPDATE rights on organization_id).
    const { data: existing } = await supabase
      .from('venues')
      .select('id')
      .eq('organization_id', orgId)
      .eq('name', v.data.name)
      .maybeSingle();
    if (existing) venueId = existing.id;
    else {
      const { data, error } = await supabase
        .from('venues')
        .insert({ organization_id: orgId, name: v.data.name })
        .select('id')
        .single();
      if (error) return { error: dbErrorKey(error, 'create_venue') };
      venueId = data.id;
    }
  }

  const sessions = eventOccurrences(e, org.timezone);
  if (sessions.length > MAX_OCCURRENCES) return { fieldErrors: { repeatUntil: 'event.tooMany' } };
  const seriesId = sessions.length > 1 ? randomUUID() : null;
  const { error } = await supabase.from('events').insert(
    sessions.map((s) => ({
      organization_id: orgId,
      team_id: e.team_id ?? null,
      venue_id: venueId ?? null,
      series_id: seriesId,
      type: e.type,
      title: e.title,
      notes: e.notes ?? null,
      recurrence_rule: seriesId ? `WEEKLY;DAYS=${e.weekdays.join(',')};UNTIL=${e.repeat_until}` : null,
      created_by: userId,
      ...s,
    })),
  );
  if (error) return { error: dbErrorKey(error, 'create_events') };
  revalidatePath(`/app/${orgId}/calendar`);
  redirect(`/app/${orgId}/calendar?month=${e.date.slice(0, 7)}`);
}

export async function cancelEventAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, eventId] = ids(form, 'organizationId', 'eventId') ?? [];
  if (!orgId || !eventId) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('events')
    .update({ status: 'cancelled' })
    .eq('id', eventId)
    .eq('organization_id', orgId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'cancel_event') };
  if (!data.length) return { error: 'error.forbidden' };
  revalidatePath(`/app/${orgId}/calendar`);
  return { success: 'event.cancelled' };
}

/** M04-05 */
export async function conveneTeamAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, eventId] = ids(form, 'organizationId', 'eventId') ?? [];
  if (!orgId || !eventId) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('convene_team', { p_event_id: eventId });
  if (error) return { error: dbErrorKey(error, 'convene_team') };
  revalidatePath(`/app/${orgId}/calendar/${eventId}`);
  return { success: 'event.convened' };
}

/** M04-05 / M04-06: answers and attendance of the whole sheet in one submit. */
export async function saveAttendanceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const [orgId, eventId] = ids(form, 'organizationId', 'eventId') ?? [];
  if (!orgId || !eventId) return { error: 'error.generic' };
  const rows = form
    .getAll('attendanceId')
    .filter((v): v is string => typeof v === 'string' && uuidSchema.safeParse(v).success)
    .slice(0, 200);
  const { supabase } = await requireUser();
  for (const id of rows) {
    const response = field(form, `response-${id}`);
    if (!ATTENDANCE_RESPONSES.some((r) => r === response)) return { error: 'error.generic' };
    const { error } = await supabase
      .from('event_attendances')
      .update({ response, attended: form.get(`attended-${id}`) === 'on' })
      .eq('id', id)
      .eq('event_id', eventId);
    if (error) return { error: dbErrorKey(error, 'save_attendance') };
  }
  revalidatePath(`/app/${orgId}/calendar/${eventId}`);
  return { success: 'event.sheetSaved' };
}
