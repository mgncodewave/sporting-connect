import { z } from 'zod';
import { amountSchema } from './finances.js';

/** Version of the data policy a consent refers to. Bump it when the policy text changes (M11-04). */
export const CONSENT_POLICY_VERSION = '2026-12';
export const CONSENT_PURPOSES = ['data_valorisation', 'communications'] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];

/** Smallest group ever shown or stored (M11-05). The database masks below it; the UI shows "< 5". */
export const MIN_GROUP_SIZE = 5;
export const AGE_BANDS = ['u12', '12_17', '18_34', '35_54', '55_plus', 'unknown'] as const;

export const consentSchema = z.object({
  purpose: z.enum(CONSENT_PURPOSES),
  grant: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const erasureSchema = z.object({
  message: z.string().trim().max(1000, 'field.tooLong'),
});

export const budgetSchema = z.object({
  season_id: z.uuid('field.required'),
  name: z.string().trim().min(2, 'field.required').max(80, 'field.tooLong'),
});

export const budgetLineSchema = (currency: string) =>
  z.object({
    category_id: z.uuid('field.required'),
    planned_amount: amountSchema(currency),
  });

export interface BudgetRow {
  categoryId: string;
  direction: 'income' | 'expense';
  planned: number;
  actual: number;
}

/**
 * M06-06: variance of a budget line. Positive = better than planned
 * (more income, or less spending), so the UI can colour it the same way for both directions.
 */
export function budgetVariance(row: BudgetRow): number {
  return row.direction === 'income' ? row.actual - row.planned : row.planned - row.actual;
}
