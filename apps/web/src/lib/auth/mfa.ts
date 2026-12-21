import 'server-only';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
export type MfaState = { kind: 'ok' } | { kind: 'challenge'; factorId: string } | { kind: 'enroll'; required: boolean };

/**
 * M01-03 + decision 21/12/2026: 2FA is mandatory for administrators (roles.write / organization.write),
 * optional for everyone else. The database enforces it too (private.has_permission requires aal2).
 */
export async function getMfaState(supabase: Supabase): Promise<MfaState> {
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) throw new Error('mfa.no_session');
  if (claims.aal === 'aal2') return { kind: 'ok' };

  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error('mfa.list_failed');
  const verified = factors.totp[0];
  if (verified) return { kind: 'challenge', factorId: verified.id };

  const { data: adminRoles, error: rolesError } = await supabase
    .from('user_organization_roles')
    .select('id, roles!inner(requires_mfa)')
    .eq('user_id', claims.sub)
    .eq('status', 'active')
    .eq('roles.requires_mfa', true)
    .limit(1);
  if (rolesError) throw new Error('mfa.roles_failed');
  return adminRoles.length > 0 ? { kind: 'enroll', required: true } : { kind: 'ok' };
}
