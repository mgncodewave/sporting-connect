'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { CONSENT_POLICY_VERSION, consentSchema, erasureSchema, uuidSchema } from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function session() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId };
}

/**
 * M11-04: give or revoke a consent. The database decides who may: the person (own member record)
 * or a members.write manager recording a written consent. History is kept and audited.
 */
export async function setConsentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const memberId = field(form, 'memberId');
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(memberId).success || (orgId && !uuidSchema.safeParse(orgId).success)) {
    return { error: 'error.forbidden' };
  }
  const parsed = consentSchema.safeParse({ purpose: field(form, 'purpose'), grant: field(form, 'grant') });
  if (!parsed.success) return { error: 'error.forbidden' };
  const { supabase, userId } = await session();
  if (await isRateLimited(`consent:${userId}`, 60)) return { error: 'error.rateLimited' };
  const { error } = await supabase.rpc('set_consent', {
    p_member: memberId,
    p_purpose: parsed.data.purpose,
    p_grant: parsed.data.grant,
    p_policy_version: CONSENT_POLICY_VERSION,
  });
  if (error) return { error: dbErrorKey(error, 'set_consent') };
  revalidatePath('/app/account/data');
  if (orgId) revalidatePath(`/app/${orgId}/members/${memberId}`);
  return { success: parsed.data.grant ? 'consent.granted' : 'consent.revoked' };
}

/** Right to erasure: recorded here, handled by the platform back-office (S9). One open request at a time. */
export async function requestErasureAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = erasureSchema.safeParse({ message: field(form, 'message') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase, userId } = await session();
  if (await isRateLimited(`erasure:${userId}`, 5)) return { error: 'error.rateLimited' };
  const { error } = await supabase.rpc('request_erasure', { p_message: parsed.data.message || undefined });
  if (error) return { error: dbErrorKey(error, 'request_erasure') };
  revalidatePath('/app/account/data');
  return { success: 'privacy.erasureSent' };
}
