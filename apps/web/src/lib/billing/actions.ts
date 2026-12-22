'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { subscriptionChangeSchema } from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Issues the invoice for a plan change; the database prices it and checks organization.write. */
export async function requestPlanChangeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = subscriptionChangeSchema.safeParse({
    organization_id: field(form, 'organizationId'),
    plan_id: field(form, 'planId'),
    cycle: field(form, 'cycle'),
  });
  if (!parsed.success) return { error: 'error.forbidden' };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  if (await isRateLimited(`plan:${userId}`, 10)) return { error: 'error.rateLimited' };
  const { error } = await supabase.rpc('request_plan_change', {
    p_org: parsed.data.organization_id,
    p_plan: parsed.data.plan_id,
    p_cycle: parsed.data.cycle,
  });
  if (error) return { error: error.code === '22023' ? 'plan.priceNotSet' : dbErrorKey(error, 'request_plan_change') };
  revalidatePath(`/app/${parsed.data.organization_id}/settings/subscription`);
  return { success: 'plan.invoiceIssued' };
}
