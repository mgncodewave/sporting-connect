import { describe, expect, it } from 'vitest';
import {
  createOrganizationSchema,
  customRoleSchema,
  inviteTokenSchema,
  roleCodeFromName,
  safeNextPath,
} from './organization.js';
import { PERMISSIONS } from './permissions.js';

const valid = {
  type: 'club',
  name: 'AS Libreville',
  countryCode: 'GA',
  locale: 'fr-GA',
  timezone: 'Africa/Libreville',
  currencyCode: 'XAF',
  disciplineCodes: ['football'],
  email: '',
  phone: '+24101020304',
};

describe('createOrganizationSchema', () => {
  it('accepts a complete wizard payload and drops empty optionals', () => {
    const r = createOrganizationSchema.parse(valid);
    expect(r.email).toBeUndefined();
    expect(r.phone).toBe('+24101020304');
  });
  it('rejects unknown type, bad phone and duplicate disciplines', () => {
    expect(createOrganizationSchema.safeParse({ ...valid, type: 'gym' }).success).toBe(false);
    expect(createOrganizationSchema.safeParse({ ...valid, phone: '0102' }).success).toBe(false);
    expect(createOrganizationSchema.safeParse({ ...valid, disciplineCodes: ['a1', 'a1'] }).success).toBe(false);
  });
  it('rejects an unknown time zone', () => {
    expect(createOrganizationSchema.safeParse({ ...valid, timezone: 'Mars/Olympus' }).success).toBe(false);
  });
  it('rejects a foundation date in the future', () => {
    expect(createOrganizationSchema.safeParse({ ...valid, foundedOn: '2999-01-01' }).success).toBe(false);
  });
});

describe('customRoleSchema', () => {
  it('only accepts catalog permissions', () => {
    const base = { organizationId: crypto.randomUUID(), name: 'Logistique' };
    expect(customRoleSchema.safeParse({ ...base, permissions: ['teams.read'] }).success).toBe(true);
    expect(customRoleSchema.safeParse({ ...base, permissions: ['root.all'] }).success).toBe(false);
    expect(customRoleSchema.safeParse({ ...base, permissions: [] }).success).toBe(false);
  });
  it('catalog has no duplicates', () => {
    expect(new Set(PERMISSIONS).size).toBe(PERMISSIONS.length);
  });
});

describe('helpers', () => {
  it('derives a valid role code', () => {
    expect(roleCodeFromName('Responsable Équipement')).toBe('responsable_equipement');
    expect(roleCodeFromName('2e adjoint')).toBe('role_2e_adjoint');
  });
  it('blocks open redirects', () => {
    expect(safeNextPath('/invite/abc')).toBe('/invite/abc');
    expect(safeNextPath('//evil.com')).toBe('/app');
    expect(safeNextPath('https://evil.com')).toBe('/app');
    expect(safeNextPath('/\\evil.com')).toBe('/app');
    expect(safeNextPath(undefined)).toBe('/app');
  });
  it('validates invitation tokens', () => {
    expect(inviteTokenSchema.safeParse('a'.repeat(64)).success).toBe(true);
    expect(inviteTokenSchema.safeParse('../../etc').success).toBe(false);
  });
});
