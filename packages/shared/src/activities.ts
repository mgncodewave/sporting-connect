import { z } from 'zod';

export const TEAM_ROLES = ['player', 'captain', 'coach'] as const;
export const TEAM_GENDERS = ['female', 'male', 'mixed'] as const;
export const EVENT_TYPES = ['training', 'match', 'meeting', 'other'] as const;
export const ATTENDANCE_RESPONSES = ['pending', 'yes', 'no', 'maybe'] as const;
export type AttendanceResponse = (typeof ATTENDANCE_RESPONSES)[number];

/** M04-04: a series is materialized session by session, capped per creation. */
export const MAX_OCCURRENCES = 100;

const uuid = z.uuid();
const optUuid = z.union([z.literal('').transform(() => undefined), z.uuid()]).optional();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid');
const text = (min: number, max: number, key: string) => z.string().trim().min(min, key).max(max, 'field.tooLong');

export const seasonSchema = z
  .object({
    label: text(2, 50, 'season.labelRequired'),
    starts_on: isoDate,
    ends_on: isoDate,
  })
  .refine((s) => s.ends_on > s.starts_on, { path: ['ends_on'], message: 'season.endBeforeStart' });

export const teamSchema = z.object({
  season_id: uuid,
  discipline_id: uuid,
  name: text(2, 80, 'team.nameRequired'),
  category: text(1, 50, 'team.categoryRequired'),
  gender: z.union([z.literal('').transform(() => undefined), z.enum(TEAM_GENDERS)]).optional(),
  head_coach_id: optUuid,
});

export const teamMemberSchema = z.object({
  member_id: uuid,
  role: z.enum(TEAM_ROLES).default('player'),
  jersey_number: z
    .union([z.literal('').transform(() => undefined), z.coerce.number().int().min(0).max(999)])
    .optional(),
});

export const venueSchema = z.object({
  name: text(2, 100, 'venue.nameRequired'),
  address: z
    .string()
    .trim()
    .max(300, 'field.tooLong')
    .transform((v) => v || undefined)
    .optional(),
  capacity: z.union([z.literal('').transform(() => undefined), z.coerce.number().int().min(1).max(200000)]).optional(),
});

export const eventSchema = z
  .object({
    team_id: optUuid,
    venue_id: optUuid,
    type: z.enum(EVENT_TYPES).default('training'),
    title: text(2, 120, 'event.titleRequired'),
    date: isoDate,
    start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'event.timeInvalid'),
    duration_min: z.coerce.number().int().min(15, 'event.durationInvalid').max(720, 'event.durationInvalid'),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7).default([]),
    repeat_until: z.union([z.literal('').transform(() => undefined), isoDate]).optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'field.tooLong')
      .transform((v) => v || undefined)
      .optional(),
  })
  .refine((e) => !e.weekdays.length || (e.repeat_until && e.repeat_until >= e.date), {
    path: ['repeat_until'],
    message: 'event.repeatUntilRequired',
  });
export type EventInput = z.infer<typeof eventSchema>;

// ---------------------------------------------------------------------------
// Fuseau horaire : l'heure saisie est celle du club (organizations.timezone), stockée en UTC.
// ---------------------------------------------------------------------------
function tzOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - utcMs;
}

/** Wall-clock date and time in `timeZone` → UTC instant (handles DST: offset re-checked once). */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [h, min] = time.split(':').map(Number) as [number, number];
  const wall = Date.UTC(y, m - 1, d, h, min);
  let utc = wall - tzOffsetMs(wall, timeZone);
  utc = wall - tzOffsetMs(utc, timeZone);
  return new Date(utc);
}

/** Sessions of an event: one, or every chosen weekday (0 = Sunday) from `date` to `repeat_until` inclusive. */
export function eventOccurrences(
  e: Pick<EventInput, 'date' | 'start_time' | 'duration_min' | 'weekdays' | 'repeat_until'>,
  timeZone: string,
): { starts_at: string; ends_at: string }[] {
  const days: string[] = [];
  if (!e.weekdays.length || !e.repeat_until) days.push(e.date);
  else {
    const wanted = new Set(e.weekdays);
    for (let t = Date.parse(`${e.date}T00:00:00Z`); t <= Date.parse(`${e.repeat_until}T00:00:00Z`); t += 86_400_000) {
      if (wanted.has(new Date(t).getUTCDay())) days.push(new Date(t).toISOString().slice(0, 10));
      if (days.length > MAX_OCCURRENCES) break;
    }
  }
  return days.map((day) => {
    const start = zonedToUtc(day, e.start_time, timeZone);
    return {
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + e.duration_min * 60_000).toISOString(),
    };
  });
}

/** Ready-to-paste convocation for the team's WhatsApp group (no automatic sending in V1). */
export function convocationLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
