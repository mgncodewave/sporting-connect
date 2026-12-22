'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { complianceDueSchema, legalMessageSchema, legalRequestSchema, uuidSchema } from '@sc/shared';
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

const base = (orgId: string) => `/app/${orgId}/legal`;

/** M09-03: the database checks legal.write and that the item belongs to the organization. */
export async function setComplianceDueAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const itemId = field(form, 'itemId');
  if (!c || !uuidSchema.safeParse(itemId).success) return { error: 'error.forbidden' };
  const parsed = complianceDueSchema.safeParse({ due_on: field(form, 'dueOn') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { error } = await c.supabase.rpc('set_compliance_due', { p_item: itemId, p_due: parsed.data.due_on });
  if (error) return { error: dbErrorKey(error, 'set_compliance_due') };
  revalidatePath(`${base(c.orgId)}/compliance`);
  return { success: 'legal.saved' };
}

export async function completeComplianceAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const itemId = field(form, 'itemId');
  const proof = field(form, 'proofDocumentId');
  if (!c || !uuidSchema.safeParse(itemId).success || (proof && !uuidSchema.safeParse(proof).success)) {
    return { error: 'error.forbidden' };
  }
  const { error } = await c.supabase.rpc('complete_compliance', {
    p_item: itemId,
    p_proof: proof || undefined,
    p_not_applicable: field(form, 'notApplicable') === 'true',
  });
  if (error) return { error: dbErrorKey(error, 'complete_compliance') };
  revalidatePath(`${base(c.orgId)}/compliance`);
  return { success: 'legal.saved' };
}

/** M09-04 */
export async function openLegalRequestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = legalRequestSchema.safeParse({
    subject: field(form, 'subject'),
    description: field(form, 'description'),
    priority: field(form, 'priority'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`legal:${c.userId}`, 5)) return { error: 'error.rateLimited' };
  const { error } = await c.supabase.rpc('open_legal_request', {
    p_org: c.orgId,
    p_subject: parsed.data.subject,
    p_description: parsed.data.description,
    p_priority: parsed.data.priority,
  });
  if (error) return { error: dbErrorKey(error, 'open_legal_request') };
  revalidatePath(`${base(c.orgId)}/requests`);
  return { success: 'legal.requestSent' };
}

/** RLS: only the organization's legal managers and the assigned expert, on an open request. */
export async function sendLegalMessageAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const requestId = field(form, 'requestId');
  if (!c || !uuidSchema.safeParse(requestId).success) return { error: 'error.forbidden' };
  const parsed = legalMessageSchema.safeParse({ body: field(form, 'body') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`legalmsg:${c.userId}`, 60)) return { error: 'error.rateLimited' };
  const { error } = await c.supabase
    .from('legal_request_messages')
    .insert({ legal_request_id: requestId, body: parsed.data.body });
  if (error) return { error: dbErrorKey(error, 'send_legal_message') };
  revalidatePath(`${base(c.orgId)}/requests/${requestId}`);
  return { success: 'legal.messageSent' };
}

export async function closeLegalRequestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const requestId = field(form, 'requestId');
  if (!c || !uuidSchema.safeParse(requestId).success) return { error: 'error.forbidden' };
  const { error } = await c.supabase.rpc('set_legal_request_status', { p_request: requestId, p_status: 'closed' });
  if (error) return { error: dbErrorKey(error, 'close_legal_request') };
  revalidatePath(`${base(c.orgId)}/requests`, 'layout');
  return { success: 'legal.closed' };
}
