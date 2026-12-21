import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isProd } from '@/env';

/** Pending email kept server-side in an HttpOnly cookie, never in the URL (PII). */
const PENDING_EMAIL_COOKIE = 'sc_pending_email';
const COOKIE_PATH = '/verify';

export async function goVerify(email: string): Promise<never> {
  (await cookies()).set(PENDING_EMAIL_COOKIE, email, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: COOKIE_PATH,
    maxAge: 600,
  });
  redirect('/verify');
}

export async function readPendingEmail(): Promise<string> {
  return (await cookies()).get(PENDING_EMAIL_COOKIE)?.value ?? '';
}

export async function clearPendingEmail(): Promise<void> {
  (await cookies()).delete({ name: PENDING_EMAIL_COOKIE, path: COOKIE_PATH });
}
