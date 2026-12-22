import { z } from 'zod';

export const PLAN_CODES = ['decouverte', 'essentiel', 'pro', 'reseau'] as const;
export const BILLING_CYCLES = ['monthly', 'yearly'] as const;
export const LEGAL_CONTENT_KINDS = ['resource', 'template', 'requirement'] as const;
export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;

// Empty field = not set yet (null): prices and limits are never invented.
const optionalNumber = (max: number) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, ''))
    .refine((v) => v === '' || /^\d{1,12}$/.test(v), 'amount.invalid')
    .transform((v) => (v === '' ? null : Number(v)))
    .refine((v) => v === null || v <= max, 'amount.invalid');

export const planTermsSchema = z.object({
  price_monthly: optionalNumber(1e11),
  price_yearly: optionalNumber(1e11),
  currency: z.union([z.literal('').transform(() => null), z.string().regex(/^[A-Z]{3}$/, 'field.invalid')]),
  members_max: optionalNumber(1_000_000),
  storage_mb: optionalNumber(10_000_000),
});

export const subscriptionChangeSchema = z.object({
  organization_id: z.uuid(),
  plan_id: z.uuid(),
  cycle: z.enum(BILLING_CYCLES),
});

export const resolutionSchema = z.object({
  note: z.string().trim().max(1000, 'field.tooLong'),
});
