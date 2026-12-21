import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
export const PASSWORD = 'Sport2026Connect!';

/** Latest 6-digit code sent to `email` (local Mailpit only). */
export async function readOtp(request: APIRequestContext, email: string, subject?: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const query = `to:${email}${subject ? ` subject:"${subject}"` : ''}`;
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(query)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length) {
      const msg = (await (await request.get(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`)).json()) as {
        Text: string;
      };
      const code = msg.Text.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('OTP email not received');
}

export function uniqueEmail(prefix: string, project: string): string {
  return `${prefix}-${project}-${Date.now()}@test.local`;
}

/** Signs up and confirms the account; the page ends on the post-verification destination. */
export async function signUp(page: Page, request: APIRequestContext, firstName: string, email: string) {
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill('Test');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer un compte' }).click();
  await expect(page).toHaveURL(/\/verify/);
  await page.getByLabel('Code de vérification').fill(await readOtp(request, email));
  await page.getByRole('button', { name: 'Vérifier mon e-mail' }).click();
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits) for the authenticator-app step. */
export function totp(secret: string, now = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  return ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}
