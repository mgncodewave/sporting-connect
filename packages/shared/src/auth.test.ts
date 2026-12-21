import { describe, expect, it } from 'vitest';
import { otpSchema, signInSchema, signUpSchema } from './auth.js';
import { t } from './i18n.js';

const valid = { firstName: 'Awa', lastName: 'Ndong', email: ' Awa@Club.GA ', password: 'Sport2026Connect' };

describe('signUpSchema (M01-01)', () => {
  it('accepts a valid payload and normalizes the email', () => {
    expect(signUpSchema.parse(valid).email).toBe('awa@club.ga');
  });
  it.each([
    ['short', 'Ab1', 'password.tooShort'],
    ['no upper', 'sport2026connect', 'password.upper'],
    ['no digit', 'SportConnectClub', 'password.digit'],
  ])('rejects a weak password (%s)', (_, password, key) => {
    const r = signUpSchema.safeParse({ ...valid, password });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain(key);
  });
  it('rejects an invalid email', () => {
    expect(signUpSchema.safeParse({ ...valid, email: 'not-an-email' }).success).toBe(false);
  });
});

describe('signInSchema / otpSchema', () => {
  it('requires a password', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
  it('accepts exactly 6 digits', () => {
    expect(otpSchema.safeParse({ email: 'a@b.co', token: '123456' }).success).toBe(true);
    expect(otpSchema.safeParse({ email: 'a@b.co', token: '12345a' }).success).toBe(false);
  });
});

describe('t', () => {
  it('translates and falls back on unknown keys', () => {
    expect(t('auth.signIn', 'en')).toBe('Sign in');
    expect(t('unknown.key')).toBe(t('error.generic'));
  });
});
