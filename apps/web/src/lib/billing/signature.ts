import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 (hex) of the raw body, compared in constant time. */
export function validSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
