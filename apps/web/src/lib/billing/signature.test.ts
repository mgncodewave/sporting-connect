import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { validSignature } from './signature';

const secret = 'test-secret-with-at-least-32-characters!!';
const sign = (b: string) => createHmac('sha256', secret).update(b).digest('hex');

describe('validSignature', () => {
  it('accepts the exact body only', () => {
    const body = '{"invoice_id":"x","amount":250000}';
    expect(validSignature(body, sign(body), secret)).toBe(true);
    expect(validSignature(body.replace('250000', '1'), sign(body), secret)).toBe(false);
  });
  it('rejects missing or malformed signatures', () => {
    expect(validSignature('{}', null, secret)).toBe(false);
    expect(validSignature('{}', 'zz', secret)).toBe(false);
  });
});
