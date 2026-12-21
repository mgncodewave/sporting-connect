import { z } from 'zod';

export const ACCOUNT_TYPES = ['cash', 'bank', 'mobile_money', 'other'] as const;
export const DIRECTIONS = ['income', 'expense'] as const;
export const PAYMENT_METHODS = ['cash', 'mobile_money', 'bank_transfer', 'card', 'cheque', 'other'] as const;
export const FEE_STATUSES = ['pending', 'partial', 'paid', 'cancelled'] as const;
export type FeeStatus = (typeof FEE_STATUSES)[number] | 'overdue';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid');
const text = (min: number, max: number, key: string) => z.string().trim().min(min, key).max(max, 'field.tooLong');
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'field.tooLong')
    .transform((v) => v || undefined)
    .optional();

/** Number of decimals of a currency (XAF: 0, EUR: 2), from the platform, never hard-coded. */
export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function formatMoney(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}

/** Amount typed by a person: spaces and a decimal comma accepted; decimals limited by the currency. */
export function amountSchema(currency: string, allowZero = false) {
  const digits = currencyDigits(currency);
  return z
    .string()
    .transform((v) => v.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'))
    .pipe(
      z
        .string()
        .regex(digits ? new RegExp(`^\\d{1,12}(\\.\\d{1,${digits}})?$`) : /^\d{1,12}$/, 'amount.invalid')
        .transform(Number)
        .refine((n) => allowZero || n > 0, 'amount.invalid'),
    );
}

export const accountSchema = (currency: string) =>
  z.object({
    name: text(2, 80, 'account.nameRequired'),
    type: z.enum(ACCOUNT_TYPES),
    opening_balance: amountSchema(currency, true),
  });

export const transactionSchema = (currency: string) =>
  z.object({
    account_id: z.uuid('account.required'),
    category_id: z.uuid('category.required'),
    direction: z.enum(DIRECTIONS),
    amount: amountSchema(currency),
    occurred_on: isoDate,
    counterparty: optText(120),
    description: optText(300),
  });

export const feePlanSchema = (currency: string) =>
  z.object({
    season_id: z.uuid(),
    name: text(2, 80, 'feePlan.nameRequired'),
    amount: amountSchema(currency),
    category: optText(50),
    due_date: z.union([z.literal('').transform(() => undefined), isoDate]).optional(),
  });

export const paymentSchema = (currency: string) =>
  z.object({
    account_id: z.uuid('account.required'),
    amount: amountSchema(currency),
    method: z.enum(PAYMENT_METHODS),
    paid_on: isoDate,
    provider_ref: optText(80),
  });

/** M06-04: "overdue" is not stored, it follows from the due date. */
export function feeStatus(status: (typeof FEE_STATUSES)[number], dueDate: string, today: string): FeeStatus {
  return (status === 'pending' || status === 'partial') && dueDate < today ? 'overdue' : status;
}
