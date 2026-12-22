'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  CONTENT_STATUSES,
  LEGAL_CONTENT_KINDS,
  legalMessageSchema,
  planTermsSchema,
  resolutionSchema,
  subscriptionChangeSchema,
  uuidSchema,
} from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ADMIN = '/app/admin';

/** Every back-office function re-checks the platform admin and 2FA in the database. */
async function session() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  if (await isRateLimited(`platform:${userId}`, 300)) return null;
  return { supabase, userId };
}

export async function setPlanTermsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const planId = field(form, 'planId');
  const s = await session();
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(planId).success) return { error: 'error.forbidden' };
  const parsed = planTermsSchema.safeParse({
    price_monthly: field(form, 'priceMonthly'),
    price_yearly: field(form, 'priceYearly'),
    currency: field(form, 'currency').toUpperCase(),
    members_max: field(form, 'membersMax'),
    storage_mb: field(form, 'storageMb'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const d = parsed.data;
  const { error } = await s.supabase.rpc('admin_set_plan_terms', {
    p_plan: planId,
    p_price_monthly: d.price_monthly,
    p_price_yearly: d.price_yearly,
    p_currency: d.currency,
    p_members_max: d.members_max,
    p_storage_mb: d.storage_mb,
  });
  if (error) return { error: dbErrorKey(error, 'admin_set_plan_terms') };
  revalidatePath(ADMIN, 'layout');
  return { success: 'platform.saved' };
}

export async function setSubscriptionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  if (!s) return { error: 'error.rateLimited' };
  const parsed = subscriptionChangeSchema.safeParse({
    organization_id: field(form, 'organizationId'),
    plan_id: field(form, 'planId'),
    cycle: field(form, 'cycle'),
  });
  if (!parsed.success) return { error: 'error.forbidden' };
  const { error } = await s.supabase.rpc('admin_set_subscription', {
    p_org: parsed.data.organization_id,
    p_plan: parsed.data.plan_id,
    p_cycle: parsed.data.cycle,
  });
  if (error) return { error: dbErrorKey(error, 'admin_set_subscription') };
  revalidatePath(ADMIN, 'layout');
  return { success: 'platform.saved' };
}

export async function resolvePrivacyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const requestId = field(form, 'requestId');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(requestId).success) return { error: 'error.forbidden' };
  const parsed = resolutionSchema.safeParse({ note: field(form, 'note') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const accept = field(form, 'decision') === 'accept';
  if (accept && field(form, 'confirm') !== 'on') return { error: 'platform.confirmRequired' };
  const { error } = await s.supabase.rpc('admin_resolve_privacy_request', {
    p_request: requestId,
    p_accept: accept,
    p_note: parsed.data.note,
  });
  if (error) return { error: dbErrorKey(error, 'admin_resolve_privacy_request') };
  revalidatePath(`${ADMIN}/privacy`);
  return { success: 'platform.saved' };
}

export async function moderatePostAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const postId = field(form, 'postId');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(postId).success) return { error: 'error.forbidden' };
  const { error } = await s.supabase.rpc('admin_moderate_post', {
    p_post: postId,
    p_hide: field(form, 'hide') === 'true',
  });
  if (error) return { error: dbErrorKey(error, 'admin_moderate_post') };
  revalidatePath(`${ADMIN}/moderation`);
  return { success: 'platform.saved' };
}

export async function assignLegalRequestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const requestId = field(form, 'requestId');
  const professionalId = field(form, 'professionalId');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(requestId).success || !uuidSchema.safeParse(professionalId).success) {
    return { error: 'error.forbidden' };
  }
  const { error } = await s.supabase.rpc('admin_assign_legal_request', {
    p_request: requestId,
    p_professional: professionalId,
  });
  if (error) return { error: error.code === '22023' ? 'platform.expertCountry' : dbErrorKey(error, 'admin_assign') };
  revalidatePath(`${ADMIN}/legal`);
  return { success: 'platform.saved' };
}

export async function setProfessionalStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const id = field(form, 'professionalId');
  const status = field(form, 'status');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(id).success || !['approved', 'suspended'].includes(status))
    return { error: 'error.forbidden' };
  const { error } = await s.supabase.rpc('admin_set_professional_status', { p_professional: id, p_status: status });
  if (error) return { error: dbErrorKey(error, 'admin_set_professional_status') };
  revalidatePath(`${ADMIN}/legal`);
  return { success: 'platform.saved' };
}

export async function setLegalContentStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const id = field(form, 'contentId');
  const kind = field(form, 'kind');
  const status = field(form, 'status');
  if (!s) return { error: 'error.rateLimited' };
  if (
    !uuidSchema.safeParse(id).success ||
    !(LEGAL_CONTENT_KINDS as readonly string[]).includes(kind) ||
    !(CONTENT_STATUSES as readonly string[]).includes(status)
  ) {
    return { error: 'error.forbidden' };
  }
  const { error } = await s.supabase.rpc('admin_set_legal_status', { p_kind: kind, p_id: id, p_status: status });
  if (error) return { error: dbErrorKey(error, 'admin_set_legal_status') };
  revalidatePath(`${ADMIN}/legal`);
  return { success: 'platform.saved' };
}

/** Expert space: the database lets only the assigned expert write on an open request. */
export async function expertMessageAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const requestId = field(form, 'requestId');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(requestId).success) return { error: 'error.forbidden' };
  const parsed = legalMessageSchema.safeParse({ body: field(form, 'body') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { error } = await s.supabase
    .from('legal_request_messages')
    .insert({ legal_request_id: requestId, body: parsed.data.body });
  if (error) return { error: dbErrorKey(error, 'expert_message') };
  revalidatePath(`/app/expert/${requestId}`);
  return { success: 'legal.messageSent' };
}

export async function expertStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const requestId = field(form, 'requestId');
  const status = field(form, 'status');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(requestId).success || !['in_progress', 'answered'].includes(status)) {
    return { error: 'error.forbidden' };
  }
  const { error } = await s.supabase.rpc('set_legal_request_status', { p_request: requestId, p_status: status });
  if (error) return { error: dbErrorKey(error, 'expert_status') };
  revalidatePath('/app/expert', 'layout');
  return { success: 'platform.saved' };
}

export async function handleContactAction(_prev: FormState, form: FormData): Promise<FormState> {
  const s = await session();
  const messageId = field(form, 'messageId');
  if (!s) return { error: 'error.rateLimited' };
  if (!uuidSchema.safeParse(messageId).success) return { error: 'error.forbidden' };
  const { error } = await s.supabase.rpc('admin_handle_contact_message', { p_id: messageId });
  if (error) return { error: dbErrorKey(error, 'admin_handle_contact_message') };
  revalidatePath(`${ADMIN}/contact`);
  return { success: 'platform.saved' };
}
