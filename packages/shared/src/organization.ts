import { z } from 'zod';
import { emailSchema } from './auth.js';
import { PERMISSIONS } from './permissions.js';

export const ORGANIZATION_TYPES = ['club', 'association', 'league', 'federation'] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'field.tooLong')
    .transform((v) => v || undefined)
    .optional();

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid')
  .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v) <= new Date(), 'date.future');

export const orgIdentitySchema = z.object({
  name: z.string().trim().min(2, 'org.nameRequired').max(150, 'field.tooLong'),
  shortName: optionalText(30),
  registrationNumber: optionalText(50),
  foundedOn: z
    .union([z.literal(''), isoDate])
    .optional()
    .transform((v) => v || undefined),
  email: z
    .union([z.literal(''), emailSchema])
    .optional()
    .transform((v) => v || undefined),
  phone: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .regex(/^\+[0-9]{6,15}$/, 'phone.invalid'),
    ])
    .optional()
    .transform((v) => v || undefined),
  primaryColor: z
    .union([z.literal(''), z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color.invalid')])
    .optional()
    .transform((v) => v || undefined),
});

/** True for an IANA time zone the runtime knows (e.g. Africa/Libreville). */
export function isTimeZone(v: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

export const orgRegionalSchema = z.object({
  countryCode: z.string().regex(/^[A-Z]{2}$/, 'country.required'),
  locale: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, 'locale.invalid'),
  timezone: z.string().min(1, 'timezone.required').max(64).refine(isTimeZone, 'timezone.required'),
  currencyCode: z.string().regex(/^[A-Z]{3}$/, 'currency.invalid'),
});

export const disciplineCodesSchema = z
  .array(z.string().regex(/^[a-z][a-z0-9_]{1,49}$/))
  .max(20, 'disciplines.tooMany')
  .refine((a) => new Set(a).size === a.length, 'disciplines.duplicate');

export const createOrganizationSchema = z
  .object({
    type: z.enum(ORGANIZATION_TYPES, 'org.typeRequired'),
    disciplineCodes: disciplineCodesSchema,
  })
  .extend(orgIdentitySchema.shape)
  .extend(orgRegionalSchema.shape);

export const updateOrganizationSchema = orgIdentitySchema.extend({
  locale: orgRegionalSchema.shape.locale,
  timezone: orgRegionalSchema.shape.timezone,
});

export const uuidSchema = z.uuid();

export const invitationSchema = z.object({
  organizationId: uuidSchema,
  roleId: z.uuid('role.required'),
  email: emailSchema,
});

export const inviteTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const customRoleSchema = z.object({
  organizationId: uuidSchema,
  name: z.string().trim().min(2, 'role.nameRequired').max(100, 'field.tooLong'),
  permissions: z
    .array(z.enum(PERMISSIONS))
    .min(1, 'role.permissionsRequired')
    .refine((a) => new Set(a).size === a.length, 'role.permissionsRequired'),
});

export const totpSchema = z.object({
  factorId: z.uuid(),
  code: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'otp.format'),
});

/** Role code derived from a display name (ASCII snake_case, collision-safe suffix added by caller). */
export function roleCodeFromName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return /^[a-z]/.test(base) ? base : `role_${base}`.slice(0, 40);
}

/** Only same-site relative paths are allowed as post-login destinations (anti open-redirect). */
export function safeNextPath(value: unknown, fallback = '/app'): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  return /^\/[A-Za-z0-9\-._~/?=&%]*$/.test(value) && value.length <= 300 ? value : fallback;
}

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
