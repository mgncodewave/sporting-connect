'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  connectionRequestSchema,
  networkPostSchema,
  networkProfileSchema,
  orgMessageSchema,
  reportSchema,
  uuidSchema,
} from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function context(form: FormData) {
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(orgId).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId, orgId };
}

const base = (orgId: string) => `/app/${orgId}/network`;

/** M08-02: visibility (organizations) + public profile (organization_profiles). RLS: organization.write. */
export async function saveNetworkProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = networkProfileSchema.safeParse({
    visibility: field(form, 'visibility'),
    description: field(form, 'description'),
    city: field(form, 'city'),
    show_email: form.get('showEmail') === 'on',
    show_phone: form.get('showPhone') === 'on',
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { visibility, ...profile } = parsed.data;
  const { data, error } = await c.supabase.from('organizations').update({ visibility }).eq('id', c.orgId).select('id');
  if (error) return { error: dbErrorKey(error, 'network_visibility') };
  if (!data.length) return { error: 'error.forbidden' };
  // Update, else insert: an upsert would need UPDATE on the key column, which is not granted.
  const upd = await c.supabase
    .from('organization_profiles')
    .update(profile)
    .eq('organization_id', c.orgId)
    .select('organization_id');
  const pErr =
    upd.error ??
    (upd.data.length
      ? null
      : (await c.supabase.from('organization_profiles').insert({ organization_id: c.orgId, ...profile })).error);
  if (pErr) return { error: dbErrorKey(pErr, 'network_profile') };
  revalidatePath(base(c.orgId), 'layout');
  return { success: 'network.profileSaved' };
}

/** M08-03 */
export async function requestConnectionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const targetId = field(form, 'targetId');
  if (!c || !uuidSchema.safeParse(targetId).success) return { error: 'error.forbidden' };
  const parsed = connectionRequestSchema.safeParse({ message: field(form, 'message') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`conn:${c.userId}`, 20)) return { error: 'error.rateLimited' };
  const { error } = await c.supabase.rpc('request_connection', {
    p_from: c.orgId,
    p_to: targetId,
    p_message: parsed.data.message ?? undefined,
  });
  if (error) {
    return { error: error.code === '23505' ? 'network.alreadyConnected' : dbErrorKey(error, 'request_connection') };
  }
  revalidatePath(base(c.orgId));
  return { success: 'network.requested' };
}

export async function respondConnectionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const connectionId = field(form, 'connectionId');
  const decision = field(form, 'decision');
  if (!c || !uuidSchema.safeParse(connectionId).success || !['accept', 'decline'].includes(decision)) {
    return { error: 'error.forbidden' };
  }
  const { error } = await c.supabase.rpc('respond_connection', {
    p_connection: connectionId,
    p_accept: decision === 'accept',
  });
  if (error) {
    return { error: error.code === '23514' ? 'network.alreadyAnswered' : dbErrorKey(error, 'respond_connection') };
  }
  revalidatePath(base(c.orgId));
  return { success: 'network.answered' };
}

/** M08-03: RLS only lets network managers of the two connected organizations write here. */
export async function sendMessageAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const connectionId = field(form, 'connectionId');
  if (!c || !uuidSchema.safeParse(connectionId).success) return { error: 'error.forbidden' };
  const parsed = orgMessageSchema.safeParse({ body: field(form, 'body') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`msg:${c.userId}`, 60)) return { error: 'error.rateLimited' };
  const { error } = await c.supabase.from('org_messages').insert({
    connection_id: connectionId,
    sender_org_id: c.orgId,
    sender_user_id: c.userId,
    body: parsed.data.body,
  });
  if (error) return { error: dbErrorKey(error, 'send_message') };
  revalidatePath(`${base(c.orgId)}/connections/${connectionId}`);
  return { success: 'conversation.sent' };
}

/** M08-04 */
export async function createPostAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const today = field(form, 'today');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return { error: 'error.forbidden' };
  const parsed = networkPostSchema(today).safeParse({
    post_type: field(form, 'postType'),
    title: field(form, 'title'),
    body: field(form, 'body'),
    expires_on: field(form, 'expiresOn'),
  });
  if (!parsed.success) {
    return {
      fieldErrors: toFieldErrors(
        parsed.error.issues.map((i) => ({
          ...i,
          path: [{ expires_on: 'expiresOn', post_type: 'postType' }[String(i.path[0])] ?? i.path[0]!],
        })),
      ),
    };
  }
  if (await isRateLimited(`post:${c.userId}`, 10)) return { error: 'error.rateLimited' };
  const disciplineId = field(form, 'disciplineId');
  const { error } = await c.supabase.from('network_posts').insert({
    organization_id: c.orgId,
    author_id: c.userId,
    discipline_id: uuidSchema.safeParse(disciplineId).success ? disciplineId : null,
    ...parsed.data,
  });
  // The database also caps the duration (90 days) and the start date.
  if (error) return { error: error.code === '23514' ? 'post.expiryInvalid' : dbErrorKey(error, 'create_post') };
  revalidatePath(`${base(c.orgId)}/posts`);
  return { success: 'post.published' };
}

export async function deletePostAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const postId = field(form, 'postId');
  if (!c || !uuidSchema.safeParse(postId).success) return { error: 'error.forbidden' };
  const { data, error } = await c.supabase
    .from('network_posts')
    .delete()
    .eq('id', postId)
    .eq('organization_id', c.orgId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'delete_post') };
  if (!data.length) return { error: 'error.forbidden' };
  revalidatePath(`${base(c.orgId)}/posts`);
  return { success: 'post.deleted' };
}

export async function reportPostAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const postId = field(form, 'postId');
  if (!c || !uuidSchema.safeParse(postId).success) return { error: 'error.forbidden' };
  const parsed = reportSchema.safeParse({ reason: field(form, 'reason') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`report:${c.userId}`, 10)) return { error: 'error.rateLimited' };
  const { error } = await c.supabase.rpc('report_network_post', { p_post: postId, p_reason: parsed.data.reason });
  if (error) return { error: dbErrorKey(error, 'report_post') };
  revalidatePath(`${base(c.orgId)}/posts`);
  return { success: 'report.done' };
}
