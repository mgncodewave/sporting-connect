import { describe, expect, it } from 'vitest';
import { networkPostSchema, networkProfileSchema } from './network.js';

describe('network', () => {
  it('keeps contacts hidden by default input and normalizes empty fields', () => {
    const p = networkProfileSchema.parse({
      visibility: 'network',
      description: ' ',
      city: '',
      show_email: false,
      show_phone: false,
    });
    expect(p).toMatchObject({ description: null, city: null, show_email: false });
    expect(
      networkProfileSchema.safeParse({
        visibility: 'everyone',
        description: '',
        city: '',
        show_email: false,
        show_phone: false,
      }).success,
    ).toBe(false);
  });
  it('limits announcements to 90 days from today', () => {
    const s = networkPostSchema('2026-12-22');
    const base = { post_type: 'friendly', title: 'Match amical', body: 'Samedi matin' };
    expect(s.safeParse({ ...base, expires_on: '2027-03-22' }).success).toBe(true);
    expect(s.safeParse({ ...base, expires_on: '2027-03-23' }).success).toBe(false);
    expect(s.safeParse({ ...base, expires_on: '2026-12-21' }).success).toBe(false);
  });
});
