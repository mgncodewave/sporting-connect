import { describe, expect, it } from 'vitest';
import { contactSchema, planTermsSchema } from './platform.js';

describe('planTermsSchema', () => {
  it('keeps empty fields as "not set" (null), never as zero', () => {
    const r = planTermsSchema.parse({
      price_monthly: '',
      price_yearly: '',
      currency: '',
      members_max: '',
      storage_mb: '',
    });
    expect(r).toEqual({ price_monthly: null, price_yearly: null, currency: null, members_max: null, storage_mb: null });
  });
  it('accepts grouped digits and rejects decimals or bad currencies', () => {
    expect(
      planTermsSchema.parse({
        price_monthly: '15 000',
        price_yearly: '',
        currency: 'XAF',
        members_max: '50',
        storage_mb: '',
      }).price_monthly,
    ).toBe(15000);
    expect(
      planTermsSchema.safeParse({
        price_monthly: '1.5',
        price_yearly: '',
        currency: 'XAF',
        members_max: '',
        storage_mb: '',
      }).success,
    ).toBe(false);
    expect(
      planTermsSchema.safeParse({
        price_monthly: '',
        price_yearly: '',
        currency: 'xaf',
        members_max: '',
        storage_mb: '',
      }).success,
    ).toBe(false);
  });
});

describe('contactSchema', () => {
  const ok = { name: 'Awa', email: 'awa@example.org', organization: '', message: 'Bonjour, une démo ?' };
  it('accepts a valid message with no organization', () => {
    expect(contactSchema.safeParse(ok).success).toBe(true);
  });
  it('rejects a short message, a bad e-mail and a one-letter name', () => {
    const r = contactSchema.safeParse({ ...ok, name: 'A', email: 'nope', message: 'court' });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['email', 'message', 'name']);
  });
});
