'use server';

import { redirect } from 'next/navigation';
import {
  emailSchema,
  otpSchema,
  passwordSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
  totpSchema,
  type MessageKey,
} from '@sc/shared';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { audit, clientKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { clearPendingEmail, goVerify, goWithPendingEmail } from './pending-email';
import { isRateLimited } from './rate-limit';

export type { FormState } from '@/lib/forms';

/** 6-digit codes: strict per address (anti brute force), loose per IP (CGNAT on mobile networks). */
async function otpLimited(scope: string, email: string): Promise<boolean> {
  const perEmail = await isRateLimited(`${scope}:${email}`, 10);
  const perIp = await isRateLimited(await clientKey(scope), 60);
  return perEmail || perIp;
}

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const next = safeNextPath(field(form, 'next'));
  const parsed = signInSchema.safeParse({ email: field(form, 'email'), password: field(form, 'password') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  if (await isRateLimited(await clientKey('signin'))) return { error: 'error.rateLimited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === 'email_not_confirmed') return goVerify(parsed.data.email, next);
    // Generic message: no account enumeration.
    return { error: error.status === 429 ? 'error.rateLimited' : 'error.invalidCredentials', email: parsed.data.email };
  }
  await audit(supabase, 'auth.sign_in');
  redirect(next);
}

export async function signUpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const next = safeNextPath(field(form, 'next'));
  const raw = {
    firstName: field(form, 'firstName'),
    lastName: field(form, 'lastName'),
    email: field(form, 'email'),
    password: field(form, 'password'),
  };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: raw.email };
  // Per-IP limit kept loose: mobile carriers put many users behind one IP (CGNAT), and a club
  // registers its members from one office. Per address, Supabase Auth also caps confirmation emails.
  if (await isRateLimited(await clientKey('signup'), 60)) return { error: 'error.rateLimited' };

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
  return goVerify(parsed.data.email, next);
}

export async function verifyOtpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const next = safeNextPath(field(form, 'next'));
  const parsed = otpSchema.safeParse({ email: field(form, 'email'), token: field(form, 'token') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  if (await otpLimited('otp', parsed.data.email)) return { error: 'error.rateLimited', email: parsed.data.email };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: 'email',
  });
  if (error) return { error: 'error.invalidOtp', email: parsed.data.email };
  await clearPendingEmail('/verify');
  await audit(supabase, 'auth.email_verified');
  redirect(next);
}

/** M01-02: always the same answer whether the account exists or not (anti-enumeration). */
export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(field(form, 'email'));
  if (!parsed.success) return { fieldErrors: { email: 'email.invalid' }, email: field(form, 'email') };
  if (await isRateLimited(await clientKey('recover'), 5)) return { error: 'error.rateLimited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data);
  if (error?.status === 429) return { error: 'error.rateLimited', email: parsed.data };
  if (error) console.error(`[auth] recovery request failed: ${error.code ?? error.status}`);
  return goWithPendingEmail(parsed.data, '/reset-password');
}

/** Recovery code → short session, then the user sets a new password (behind 2FA if enabled). */
export async function verifyRecoveryAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = otpSchema.safeParse({ email: field(form, 'email'), token: field(form, 'token') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  if (await otpLimited('recover-otp', parsed.data.email))
    return { error: 'error.rateLimited', email: parsed.data.email };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: 'recovery',
  });
  if (error) return { error: 'error.invalidOtp', email: parsed.data.email };
  await clearPendingEmail('/reset-password');
  await audit(supabase, 'auth.password_recovery');
  redirect('/app/account/password');
}

export async function updatePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const password = field(form, 'password');
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { fieldErrors: { password: parsed.error.issues[0]?.message as MessageKey } };
  if (password !== field(form, 'confirm')) return { fieldErrors: { confirm: 'password.mismatch' } };
  if (await isRateLimited(await clientKey('password'), 5)) return { error: 'error.rateLimited' };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === 'weak_password' || error.code === 'same_password')
      return { fieldErrors: { password: 'password.tooShort' } };
    console.error(`[auth] password update failed: ${error.code ?? error.status}`);
    return { error: 'error.generic' };
  }
  await audit(supabase, 'auth.password_changed');
  return { success: 'account.passwordSaved' };
}

/** M01-03: enrolment confirmation and login challenge share the same call (aal1 → aal2). */
export async function verifyMfaAction(_prev: FormState, form: FormData): Promise<FormState> {
  const next = safeNextPath(field(form, 'next'));
  const parsed = totpSchema.safeParse({ factorId: field(form, 'factorId'), code: field(form, 'code') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect('/login');
  // Per account (TOTP guessing targets one account), plus a looser per-IP cap: a club office shares one IP.
  const perUser = await isRateLimited(`mfa:${claims.claims.sub}`, 10);
  if (perUser || (await isRateLimited(await clientKey('mfa'), 60))) return { error: 'error.rateLimited' };
  const { error } = await supabase.auth.mfa.challengeAndVerify(parsed.data);
  if (error) return { fieldErrors: { code: 'error.invalidOtp' } };
  await audit(supabase, field(form, 'mode') === 'enroll' ? 'auth.mfa_enrolled' : 'auth.mfa_verified');
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await audit(supabase, 'auth.sign_out');
  // Revokes the refresh token server-side, then clears cookies.
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/login');
}
