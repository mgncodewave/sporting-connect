'use server';

import { randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  createOrganizationSchema,
  customRoleSchema,
  invitationSchema,
  inviteTokenSchema,
  roleCodeFromName,
  updateOrganizationSchema,
  uuidSchema,
} from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { audit, dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId };
}

function settingsPath(orgId: string) {
  return `/app/${orgId}/settings`;
}

/** M02-01: the wizard posts everything at once; the database creates org + admin + disciplines atomically. */
export async function createOrganizationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = createOrganizationSchema.safeParse({
    type: field(form, 'type'),
    name: field(form, 'name'),
    shortName: field(form, 'shortName'),
    registrationNumber: field(form, 'registrationNumber'),
    foundedOn: field(form, 'foundedOn'),
    email: field(form, 'email'),
    phone: field(form, 'phone'),
    primaryColor: field(form, 'primaryColor'),
    countryCode: field(form, 'countryCode'),
    locale: field(form, 'locale'),
    timezone: field(form, 'timezone'),
    currencyCode: field(form, 'currencyCode'),
    disciplineCodes: form.getAll('disciplineCodes').filter((v) => typeof v === 'string'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`org-create:${userId}`, 5)) return { error: 'error.rateLimited' };

  const d = parsed.data;
  const { data: orgId, error } = await supabase.rpc('create_organization', {
    p_type: d.type,
    p_name: d.name,
    p_country_code: d.countryCode,
    p_locale: d.locale,
    p_timezone: d.timezone,
    p_currency_code: d.currencyCode,
    p_discipline_codes: d.disciplineCodes,
    p_short_name: d.shortName ?? null,
    p_registration_number: d.registrationNumber ?? null,
    p_founded_on: d.foundedOn ?? null,
    p_email: d.email ?? null,
    p_phone: d.phone ?? null,
    p_primary_color: d.primaryColor ?? null,
  });
  if (error || typeof orgId !== 'string') return { error: dbErrorKey(error ?? {}, 'create_organization') };
  // Step 5: secure the admin account (2FA is mandatory for admins), then invite the team.
  redirect(`/mfa?next=${encodeURIComponent(`${settingsPath(orgId)}?welcome=1`)}`);
}

export async function updateOrganizationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  const parsed = updateOrganizationSchema.safeParse({
    name: field(form, 'name'),
    shortName: field(form, 'shortName'),
    registrationNumber: field(form, 'registrationNumber'),
    foundedOn: field(form, 'foundedOn'),
    email: field(form, 'email'),
    phone: field(form, 'phone'),
    primaryColor: field(form, 'primaryColor'),
    locale: field(form, 'locale'),
    timezone: field(form, 'timezone'),
  });
  if (!uuidSchema.safeParse(orgId).success) return { error: 'error.generic' };
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase } = await requireUser();
  const d = parsed.data;
  const { data, error } = await supabase
    .from('organizations')
    .update({
      name: d.name,
      short_name: d.shortName ?? null,
      registration_number: d.registrationNumber ?? null,
      founded_on: d.foundedOn ?? null,
      email: d.email ?? null,
      phone: d.phone ?? null,
      primary_color: d.primaryColor ?? null,
      locale: d.locale,
      timezone: d.timezone,
    })
    .eq('id', orgId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'update_organization') };
  if (!data.length) return { error: 'error.forbidden' }; // RLS filtered the row out
  await audit(supabase, 'organization.update', orgId);
  revalidatePath(`/app/${orgId}`, 'layout');
  return { success: 'settings.saved' };
}

/** M01-05: returns the link once; only the token hash is stored. */
export async function createInvitationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = invitationSchema.safeParse({
    organizationId: field(form, 'organizationId'),
    roleId: field(form, 'roleId'),
    email: field(form, 'email'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues), email: field(form, 'email') };
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`invite:${userId}`, 30)) return { error: 'error.rateLimited' };

  const { data: token, error } = await supabase.rpc('create_invitation', {
    p_organization_id: parsed.data.organizationId,
    p_role_id: parsed.data.roleId,
    p_email: parsed.data.email,
  });
  if (error || typeof token !== 'string') return { error: dbErrorKey(error ?? {}, 'create_invitation') };

  const h = await headers();
  const origin = h.get('origin') ?? `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
  revalidatePath(settingsPath(parsed.data.organizationId));
  return { success: 'invite.created', inviteLink: `${new URL(origin).origin}/invite/${token}` };
}

export async function revokeInvitationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = field(form, 'invitationId');
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(orgId).success) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('revoke_invitation', { p_invitation_id: id });
  if (error) return { error: dbErrorKey(error, 'revoke_invitation') };
  revalidatePath(settingsPath(orgId));
  return {};
}

export async function acceptInvitationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const token = inviteTokenSchema.safeParse(field(form, 'token'));
  if (!token.success) return { error: 'error.invitationInvalid' };
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`accept:${userId}`)) return { error: 'error.rateLimited' };
  const { data: orgId, error } = await supabase.rpc('accept_invitation', { p_token: token.data });
  if (error || typeof orgId !== 'string') return { error: dbErrorKey(error ?? {}, 'accept_invitation') };
  redirect(`/app/${orgId}`);
}

export async function setMemberRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const ids = [field(form, 'organizationId'), field(form, 'userId'), field(form, 'roleId')];
  if (!ids.every((v) => uuidSchema.safeParse(v).success)) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('set_member_role', {
    p_organization_id: ids[0],
    p_user_id: ids[1],
    p_role_id: ids[2],
  });
  if (error) return { error: dbErrorKey(error, 'set_member_role') };
  revalidatePath(settingsPath(ids[0]!));
  return { success: 'settings.saved' };
}

export async function removeMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  const userId = field(form, 'userId');
  if (!uuidSchema.safeParse(orgId).success || !uuidSchema.safeParse(userId).success) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc('remove_member', { p_organization_id: orgId, p_user_id: userId });
  if (error) return { error: dbErrorKey(error, 'remove_member') };
  revalidatePath(settingsPath(orgId));
  return {};
}

/** M01-04: custom roles; the RLS policy refuses permissions the caller does not hold. */
export async function createRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = customRoleSchema.safeParse({
    organizationId: field(form, 'organizationId'),
    name: field(form, 'name'),
    permissions: form.getAll('permissions').filter((v) => typeof v === 'string'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { supabase } = await requireUser();
  const code = `${roleCodeFromName(parsed.data.name)}_${randomBytes(2).toString('hex')}`;
  const { error } = await supabase.from('roles').insert({
    organization_id: parsed.data.organizationId,
    code,
    name: parsed.data.name,
    permissions: parsed.data.permissions,
  });
  if (error) return { error: dbErrorKey(error, 'create_role') };
  await audit(supabase, 'role.create', parsed.data.organizationId);
  revalidatePath(settingsPath(parsed.data.organizationId));
  return { success: 'settings.saved' };
}

export async function deleteRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  const roleId = field(form, 'roleId');
  if (!uuidSchema.safeParse(orgId).success || !uuidSchema.safeParse(roleId).success) return { error: 'error.generic' };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('roles')
    .delete()
    .eq('id', roleId)
    .eq('organization_id', orgId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'delete_role') };
  if (!data.length) return { error: 'error.forbidden' };
  await audit(supabase, 'role.delete', orgId);
  revalidatePath(settingsPath(orgId));
  return {};
}
