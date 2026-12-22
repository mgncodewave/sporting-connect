import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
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

/** Signs up an administrator, creates a club through the wizard and completes the mandatory 2FA. Returns the org URL. */
export async function createClubAsAdmin(
  page: Page,
  request: APIRequestContext,
  project: string,
  email = uniqueEmail('admin', project),
): Promise<string> {
  await page.goto('/signup');
  await signUp(page, request, 'Awa', email);
  await page.getByRole('link', { name: 'Créer une organisation' }).click();
  await page.getByLabel('Club').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel("Nom de l'organisation").fill(`AS Test ${project} ${Date.now()}`);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Football').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: "Créer l'organisation" }).click();
  const secret = (await page.getByTestId('totp-secret').textContent())!.trim();
  await page.getByLabel('Code à 6 chiffres').fill(totp(secret));
  await page.getByRole('button', { name: 'Activer la double authentification' }).click();
  await page.waitForURL(/\/settings\?welcome=1$/);
  return new URL(page.url()).pathname.replace(/\/settings$/, '');
}

/**
 * Grants the platform-admin role to a test account. Local/CI stack only: psql on E2E_DB_URL (CI),
 * else the local Supabase database container. Never point E2E_DB_URL at a shared or production database.
 */
export function grantPlatformAdmin(email: string): void {
  if (!/^[\w.+-]+@test\.local$/.test(email)) throw new Error('only @test.local accounts can be granted');
  const sql = `insert into private.platform_admins (user_id) select id from auth.users where email = '${email}' on conflict do nothing`;
  const dbUrl = process.env.E2E_DB_URL;
  if (dbUrl) execFileSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-qc', sql]);
  else
    execFileSync('docker', [
      'exec',
      'supabase_db_sporting-connect',
      'psql',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      '-qc',
      sql,
    ]);
}
