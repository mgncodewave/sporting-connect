import { describe, expect, it } from 'vitest';
import { amountSchema, currencyDigits, feeStatus, formatMoney } from './finances.js';

describe('amounts', () => {
  it('takes the decimals from the currency', () => {
    expect(currencyDigits('XAF')).toBe(0);
    expect(currencyDigits('EUR')).toBe(2);
  });
  it('accepts spaces and a decimal comma, refuses extra decimals', () => {
    expect(amountSchema('XAF').parse('25 000')).toBe(25000);
    expect(amountSchema('EUR').parse('12,50')).toBe(12.5);
    expect(amountSchema('XAF').safeParse('25000,5').success).toBe(false);
    expect(amountSchema('XAF').safeParse('0').success).toBe(false);
    expect(amountSchema('XAF', true).parse('0')).toBe(0);
    expect(amountSchema('XAF').safeParse('-5').success).toBe(false);
  });
  it('formats with the club locale', () => {
    expect(formatMoney(25000, 'XAF', 'fr-GA').replace(/\s/g, ' ')).toBe('25 000 FCFA');
  });
});

it('derives overdue from the due date', () => {
  expect(feeStatus('pending', '2026-10-31', '2026-11-01')).toBe('overdue');
  expect(feeStatus('partial', '2026-10-31', '2026-10-31')).toBe('partial');
  expect(feeStatus('paid', '2026-10-31', '2027-01-01')).toBe('paid');
});
