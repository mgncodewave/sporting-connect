'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  DIRECTIONS,
  accountSchema,
  budgetLineSchema,
  budgetSchema,
  feePlanSchema,
  paymentSchema,
  transactionSchema,
  uuidSchema,
  type MessageKey,
} from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Session + the organization's currency, read under RLS (never taken from the form). */
async function context(form: FormData) {
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(orgId).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  const { data: org } = await supabase.from('organizations').select('currency_code').eq('id', orgId).maybeSingle();
  if (!org) return null;
  return { supabase, userId, orgId, currency: org.currency_code as string };
}

const fe = (issues: { path: PropertyKey[]; message: string }[], names: Record<string, string>) =>
  toFieldErrors(issues.map((i) => ({ ...i, path: [names[String(i.path[0])] ?? i.path[0]!] })));

const uniqueOr = (code: string | undefined, key: MessageKey, scope: string) =>
  code === '23505' ? key : dbErrorKey({ code }, scope);

/** M06-01 */
export async function createAccountAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = accountSchema(c.currency).safeParse({
    name: field(form, 'name'),
    type: field(form, 'type'),
    opening_balance: field(form, 'openingBalance') || '0',
  });
  if (!parsed.success) return { fieldErrors: fe(parsed.error.issues, { opening_balance: 'openingBalance' }) };
  const { error } = await c.supabase.from('financial_accounts').insert({ organization_id: c.orgId, ...parsed.data });
  if (error) return { error: uniqueOr(error.code, 'account.duplicate', 'create_account') };
  revalidatePath(`/app/${c.orgId}/finance`);
  return { success: 'account.created' };
}

/** M06-02 */
export async function createTransactionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = transactionSchema(c.currency).safeParse({
    account_id: field(form, 'accountId'),
    category_id: field(form, 'categoryId'),
    direction: field(form, 'direction'),
    amount: field(form, 'amount'),
    occurred_on: field(form, 'occurredOn'),
    counterparty: field(form, 'counterparty'),
    description: field(form, 'description'),
  });
  if (!parsed.success) {
    return {
      fieldErrors: fe(parsed.error.issues, {
        account_id: 'accountId',
        category_id: 'categoryId',
        occurred_on: 'occurredOn',
      }),
    };
  }
  if (await isRateLimited(`tx:${c.userId}`, 120)) return { error: 'error.rateLimited' };
  // The entry belongs to the season whose dates contain it (season totals, M06-07).
  const { data: season } = await c.supabase
    .from('seasons')
    .select('id')
    .eq('organization_id', c.orgId)
    .lte('starts_on', parsed.data.occurred_on)
    .gte('ends_on', parsed.data.occurred_on)
    .order('starts_on', { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await c.supabase
    .from('transactions')
    .insert({ organization_id: c.orgId, created_by: c.userId, season_id: season?.id ?? null, ...parsed.data });
  // 23514 = category of the other direction (checked by the database).
  if (error)
    return error.code === '23514'
      ? { fieldErrors: { categoryId: 'category.required' } }
      : { error: dbErrorKey(error, 'create_tx') };
  revalidatePath(`/app/${c.orgId}/finance`, 'layout');
  return { success: 'tx.created' };
}

/** M06-02: correction by an opposite entry; the database checks it mirrors the original exactly once. */
export async function reverseTransactionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const txId = field(form, 'transactionId');
  if (!c || !uuidSchema.safeParse(txId).success) return { error: 'error.forbidden' };
  const { data: o } = await c.supabase
    .from('transactions')
    .select('account_id, category_id, season_id, direction, amount, counterparty, description')
    .eq('id', txId)
    .eq('organization_id', c.orgId)
    .is('reversal_of', null)
    .maybeSingle();
  if (!o) return { error: 'error.forbidden' };
  const { error } = await c.supabase.from('transactions').insert({
    ...o,
    organization_id: c.orgId,
    direction: o.direction === DIRECTIONS[0] ? DIRECTIONS[1] : DIRECTIONS[0],
    occurred_on: new Date().toISOString().slice(0, 10),
    reversal_of: txId,
    created_by: c.userId,
  });
  if (error) return { error: dbErrorKey(error, 'reverse_tx') };
  revalidatePath(`/app/${c.orgId}/finance`, 'layout');
  return { success: 'tx.reverseDone' };
}

/** M06-03 */
export async function createFeePlanAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = feePlanSchema(c.currency).safeParse({
    season_id: field(form, 'seasonId'),
    name: field(form, 'name'),
    amount: field(form, 'amount'),
    category: field(form, 'category'),
    due_date: field(form, 'dueDate'),
  });
  if (!parsed.success) return { fieldErrors: fe(parsed.error.issues, { due_date: 'dueDate' }) };
  const { error } = await c.supabase.from('fee_plans').insert({ organization_id: c.orgId, ...parsed.data });
  if (error) return { error: uniqueOr(error.code, 'feePlan.duplicate', 'create_fee_plan') };
  revalidatePath(`/app/${c.orgId}/finance/fees`);
  return { success: 'feePlan.created' };
}

export async function generateFeesAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const planId = field(form, 'feePlanId');
  const teamId = field(form, 'teamId');
  if (!c || !uuidSchema.safeParse(planId).success || (teamId && !uuidSchema.safeParse(teamId).success)) {
    return { error: 'error.forbidden' };
  }
  const { error } = await c.supabase.rpc('generate_member_fees', { p_fee_plan_id: planId, p_team_id: teamId || null });
  if (error) return { error: dbErrorKey(error, 'generate_fees') };
  revalidatePath(`/app/${c.orgId}/finance/fees`);
  return {};
}

/** M06-04 / M06-05: atomic in the database (payment, income entry, receipt number, fee status). */
export async function recordPaymentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const feeId = field(form, 'memberFeeId');
  if (!c || !uuidSchema.safeParse(feeId).success) return { error: 'error.forbidden' };
  const parsed = paymentSchema(c.currency).safeParse({
    account_id: field(form, 'accountId'),
    amount: field(form, 'amount'),
    method: field(form, 'method'),
    paid_on: field(form, 'paidOn'),
    provider_ref: field(form, 'providerRef'),
  });
  if (!parsed.success) {
    return {
      fieldErrors: fe(parsed.error.issues, { account_id: 'accountId', paid_on: 'paidOn', provider_ref: 'providerRef' }),
    };
  }
  if (await isRateLimited(`pay:${c.userId}`, 60)) return { error: 'error.rateLimited' };
  const p = parsed.data;
  const { error } = await c.supabase.rpc('record_payment', {
    p_member_fee_id: feeId,
    p_account_id: p.account_id,
    p_amount: p.amount,
    p_method: p.method,
    p_paid_on: p.paid_on,
    p_provider_ref: p.provider_ref ?? null,
  });
  if (error) {
    if (error.code === '22023' && error.message.includes('amount'))
      return { fieldErrors: { amount: 'amount.tooHigh' } };
    return { error: dbErrorKey(error, 'record_payment') };
  }
  for (const path of ['', '/journal', '/fees', `/fees/${feeId}`]) revalidatePath(`/app/${c.orgId}/finance${path}`);
  return { success: 'payment.created' };
}

const budgetPath = (orgId: string) => `/app/${orgId}/finance/budget`;

/** M06-06: one budget per season (unique in the database). */
export async function createBudgetAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = budgetSchema.safeParse({ season_id: field(form, 'seasonId'), name: field(form, 'name') });
  if (!parsed.success) return { fieldErrors: fe(parsed.error.issues, { season_id: 'seasonId' }) };
  const { error } = await c.supabase.from('budgets').insert({ organization_id: c.orgId, ...parsed.data });
  if (error) return { error: uniqueOr(error.code, 'budget.duplicate', 'create_budget') };
  revalidatePath(budgetPath(c.orgId));
  redirect(`${budgetPath(c.orgId)}?season=${parsed.data.season_id}`);
}

/** Adds a line, or changes the planned amount of the category already in the budget. RLS: draft budgets only. */
export async function saveBudgetLineAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const budgetId = field(form, 'budgetId');
  if (!c || !uuidSchema.safeParse(budgetId).success) return { error: 'error.forbidden' };
  const parsed = budgetLineSchema(c.currency).safeParse({
    category_id: field(form, 'categoryId'),
    planned_amount: field(form, 'plannedAmount'),
  });
  if (!parsed.success) {
    return { fieldErrors: fe(parsed.error.issues, { category_id: 'categoryId', planned_amount: 'plannedAmount' }) };
  }
  const line = { organization_id: c.orgId, budget_id: budgetId, ...parsed.data };
  let { error } = await c.supabase.from('budget_lines').insert(line);
  if (error?.code === '23505') {
    ({ error } = await c.supabase
      .from('budget_lines')
      .update({ planned_amount: parsed.data.planned_amount })
      .eq('budget_id', budgetId)
      .eq('category_id', parsed.data.category_id));
  }
  if (error) return { error: dbErrorKey(error, 'save_budget_line') };
  revalidatePath(budgetPath(c.orgId));
  return { success: 'budget.saved' };
}

export async function deleteBudgetLineAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const lineId = field(form, 'lineId');
  if (!c || !uuidSchema.safeParse(lineId).success) return { error: 'error.forbidden' };
  const { error } = await c.supabase.from('budget_lines').delete().eq('id', lineId).eq('organization_id', c.orgId);
  if (error) return { error: dbErrorKey(error, 'delete_budget_line') };
  revalidatePath(budgetPath(c.orgId));
  return {};
}

/** Locks the budget (audited). */
export async function approveBudgetAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const budgetId = field(form, 'budgetId');
  if (!c || !uuidSchema.safeParse(budgetId).success) return { error: 'error.forbidden' };
  const { error } = await c.supabase.rpc('approve_budget', { p_budget: budgetId });
  if (error) return { error: dbErrorKey(error, 'approve_budget') };
  revalidatePath(budgetPath(c.orgId));
  return { success: 'budget.approved' };
}
