import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { uuidSchema, type OrganizationType, type Permission } from '@sc/shared';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface OrgRow {
  id: string;
  name: string;
  short_name: string | null;
  type: OrganizationType;
  registration_number: string | null;
  founded_on: string | null;
  email: string | null;
  phone: string | null;
  primary_color: string | null;
  locale: string;
  timezone: string;
  currency_code: string;
  country_id: string;
  countries: { code: string; name: string } | null;
}

/**
 * Loads an organization the current user belongs to (RLS) and their effective permissions.
 * UI hints only: every write is re-checked by the database (RLS + security definer functions).
 */
export const getOrgContext = cache(async (orgId: string) => {
  if (!uuidSchema.safeParse(orgId).success) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect('/login');

  const [orgRes, roleRes] = await Promise.all([
    supabase
      .from('organizations')
      .select(
        'id, name, short_name, type, registration_number, founded_on, email, phone, primary_color, locale, timezone, currency_code, country_id, countries(code, name)',
      )
      .eq('id', orgId)
      .maybeSingle<OrgRow>(),
    supabase
      .from('user_organization_roles')
      .select('roles(id, code, name, permissions, requires_mfa)')
      .eq('organization_id', orgId)
      .eq('user_id', claims.sub)
      .eq('status', 'active')
      .maybeSingle<{
        roles: { id: string; code: string; name: string; permissions: Permission[]; requires_mfa: boolean } | null;
      }>(),
  ]);
  if (orgRes.error || roleRes.error) throw new Error('org.load_failed');
  if (!orgRes.data || !roleRes.data?.roles) notFound();

  const role = roleRes.data.roles;
  const effective = new Set<Permission>(role.requires_mfa && claims.aal !== 'aal2' ? [] : role.permissions);
  return {
    supabase,
    userId: claims.sub,
    org: orgRes.data,
    role,
    can: (p: Permission) => effective.has(p),
  };
});
