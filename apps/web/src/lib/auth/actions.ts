'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { otpSchema, signInSchema, signUpSchema, type MessageKey } from '@sc/shared';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearPendingEmail, goVerify } from './pending-email';
import { isRateLimited } from './rate-limit';

export interface FormState {
  error?: MessageKey;
  fieldErrors?: Record<string, MessageKey>;
  email?: string;
}

type ZodLikeIssue = { path: PropertyKey[]; message: string };

function toFieldErrors(issues: ZodLikeIssue[]): Record<string, MessageKey> {
  const out: Record<string, MessageKey> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? 'form');
    // Zod's built-in email message is not a key: map it to ours.
    out[key] ??= (key === 'email' ? 'email.invalid' : i.message) as MessageKey;
  }
  return out;
}

async function clientKey(scope: string): Promise<string> {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  return `${scope}:${ip}`;
}

async function audit(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, action: string) {
  const { error } = await supabase.rpc('log_audit_event', { p_action: action });
  // Audit failure must not block the user, but is never silent. No PII in the log line.
  if (error) console.error(`[audit] ${action} failed: ${error.code}`);
}

function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
}

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: field(form, 'email'), password: field(form, 'password') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  if (isRateLimited(await clientKey('signin'))) return { error: 'error.rateLimited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === 'email_not_confirmed') return goVerify(parsed.data.email);
    // Generic message: no account enumeration.
    return { error: error.status === 429 ? 'error.rateLimited' : 'error.invalidCredentials', email: parsed.data.email };
  }
  await audit(supabase, 'auth.sign_in');
  redirect('/app');
}

export async function signUpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = {
    firstName: field(form, 'firstName'),
    lastName: field(form, 'lastName'),
    email: field(form, 'email'),
    password: field(form, 'password'),
  };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: raw.email };
  if (isRateLimited(await clientKey('signup'), 5)) return { error: 'error.rateLimited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { first_name: parsed.data.firstName, last_name: parsed.data.lastName } },
  });
  // Existing accounts get the same response (anti-enumeration); only hard failures surface.
  if (error && error.status !== 422) {
    return { error: error.status === 429 ? 'error.rateLimited' : 'error.generic', email: parsed.data.email };
  }
  if (error?.code === 'weak_password')
    return { fieldErrors: { password: 'password.tooShort' }, email: parsed.data.email };
  return goVerify(parsed.data.email);
}

export async function verifyOtpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = otpSchema.safeParse({ email: field(form, 'email'), token: field(form, 'token') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  if (isRateLimited(await clientKey('otp'))) return { error: 'error.rateLimited', email: parsed.data.email };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: 'email',
  });
  if (error) return { error: 'error.invalidOtp', email: parsed.data.email };
  await clearPendingEmail();
  await audit(supabase, 'auth.email_verified');
  redirect('/app');
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await audit(supabase, 'auth.sign_out');
  // Revokes the refresh token server-side, then clears cookies.
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/login');
}
