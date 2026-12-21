import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isProd } from '@/env';

/** Pending email kept server-side in an HttpOnly cookie scoped to one page, never in the URL (PII). */
const PENDING_EMAIL_COOKIE = 'sc_pending_email';
export type PendingPage = '/verify' | '/reset-password';

async function setPendingEmail(email: string, page: PendingPage): Promise<void> {
  (await cookies()).set(PENDING_EMAIL_COOKIE, email, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: page,
    maxAge: 600,
  });
}

/** Stores the email and goes to the code page; `next` (already validated) survives the round-trip. */
export async function goWithPendingEmail(email: string, page: PendingPage, next?: string): Promise<never> {
  await setPendingEmail(email, page);
  redirect(next && next !== '/app' ? `${page}?next=${encodeURIComponent(next)}` : page);
}

export async function goVerify(email: string, next?: string): Promise<never> {
  return goWithPendingEmail(email, '/verify', next);
}

export async function readPendingEmail(): Promise<string> {
  return (await cookies()).get(PENDING_EMAIL_COOKIE)?.value ?? '';
}

export async function clearPendingEmail(page: PendingPage): Promise<void> {
  (await cookies()).delete({ name: PENDING_EMAIL_COOKIE, path: page });
}
