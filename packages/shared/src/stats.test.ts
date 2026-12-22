import { describe, expect, it } from 'vitest';
import { budgetLineSchema, budgetVariance, consentSchema } from './stats.js';

describe('budgetVariance', () => {
  it('is positive when the result beats the plan, in both directions', () => {
    expect(budgetVariance({ categoryId: 'a', direction: 'income', planned: 100, actual: 120 })).toBe(20);
    expect(budgetVariance({ categoryId: 'b', direction: 'expense', planned: 100, actual: 130 })).toBe(-30);
    expect(budgetVariance({ categoryId: 'c', direction: 'expense', planned: 100, actual: 0 })).toBe(100);
  });
});

describe('schemas', () => {
  it('accepts only known consent purposes', () => {
    expect(consentSchema.safeParse({ purpose: 'data_valorisation', grant: 'true' }).data?.grant).toBe(true);
    expect(consentSchema.safeParse({ purpose: 'marketing', grant: 'true' }).success).toBe(false);
  });
  it('rejects decimals in a zero-decimal currency budget line', () => {
    const s = budgetLineSchema('XAF');
    const id = '8f3c5b0e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';
    expect(s.safeParse({ category_id: id, planned_amount: '150000' }).success).toBe(true);
    expect(s.safeParse({ category_id: id, planned_amount: '150000.5' }).success).toBe(false);
  });
});
