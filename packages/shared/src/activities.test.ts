import { describe, expect, it } from 'vitest';
import { MAX_OCCURRENCES, convocationLink, eventOccurrences, eventSchema, zonedToUtc } from './activities.js';

describe('zonedToUtc', () => {
  it('converts the club wall clock to UTC', () => {
    expect(zonedToUtc('2026-09-01', '17:00', 'Africa/Libreville').toISOString()).toBe('2026-09-01T16:00:00.000Z');
    expect(zonedToUtc('2026-09-01', '17:00', 'UTC').toISOString()).toBe('2026-09-01T17:00:00.000Z');
  });
  it('follows daylight saving time', () => {
    expect(zonedToUtc('2026-01-15', '18:00', 'Europe/Paris').toISOString()).toBe('2026-01-15T17:00:00.000Z');
    expect(zonedToUtc('2026-07-15', '18:00', 'Europe/Paris').toISOString()).toBe('2026-07-15T16:00:00.000Z');
  });
});

describe('eventOccurrences', () => {
  const base = { date: '2026-09-01', start_time: '17:00', duration_min: 90 };
  it('returns a single session without repetition', () => {
    expect(eventOccurrences({ ...base, weekdays: [], repeat_until: undefined }, 'UTC')).toEqual([
      { starts_at: '2026-09-01T17:00:00.000Z', ends_at: '2026-09-01T18:30:00.000Z' },
    ]);
  });
  it('repeats on the chosen weekdays up to the end date included', () => {
    const r = eventOccurrences({ ...base, weekdays: [2, 4], repeat_until: '2026-09-15' }, 'UTC');
    expect(r.map((o) => o.starts_at.slice(0, 10))).toEqual([
      '2026-09-01',
      '2026-09-03',
      '2026-09-08',
      '2026-09-10',
      '2026-09-15',
    ]);
  });
  it('stops past the cap so the server can refuse', () => {
    expect(
      eventOccurrences({ ...base, weekdays: [0, 1, 2, 3, 4, 5, 6], repeat_until: '2027-12-31' }, 'UTC'),
    ).toHaveLength(MAX_OCCURRENCES + 1);
  });
});

describe('eventSchema', () => {
  it('requires an end date when repeating', () => {
    const r = eventSchema.safeParse({
      title: 'Entraînement',
      date: '2026-09-01',
      start_time: '17:00',
      duration_min: '90',
      weekdays: ['2'],
    });
    expect(r.success).toBe(false);
  });
});

it('builds a WhatsApp share link', () => {
  expect(convocationLink('Entraînement mardi 17:00')).toBe('https://wa.me/?text=Entra%C3%AEnement%20mardi%2017%3A00');
});
