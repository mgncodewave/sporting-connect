import 'server-only';
import { headers } from 'next/headers';
import type { MessageKey } from '@sc/shared';
import type { createSupabaseServerClient } from '@/lib/supabase/server';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export interface FormState {
  error?: MessageKey;
  success?: MessageKey;
  fieldErrors?: Record<string, MessageKey>;
  email?: string;
  /** Invitation link, shown once to the inviter. */
  inviteLink?: string;
  /** Temporary share link, shown once to its creator. */
  shareLink?: string;
}

type ZodLikeIssue = { path: PropertyKey[]; message: string };

export function toFieldErrors(issues: ZodLikeIssue[]): Record<string, MessageKey> {
  const out: Record<string, MessageKey> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? 'form');
    // Zod's built-in email message is not a key: map it to ours.
    out[key] ??= (key === 'email' ? 'email.invalid' : i.message) as MessageKey;
  }
  return out;
}

export function field(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === 'string' ? v : '';
}

export async function clientKey(scope: string): Promise<string> {
  const h = await headers();
  // cf-connecting-ip is set by Cloudflare and cannot be forged; the first X-Forwarded-For hop can.
  const ip =
    h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  return `${scope}:${ip}`;
}

export async function audit(supabase: Supabase, action: string, organizationId?: string): Promise<void> {
  const { error } = await supabase.rpc('log_audit_event', { p_action: action, p_organization_id: organizationId });
  // Audit failure must not block the user, but is never silent. No PII in the log line.
  if (error) console.error(`[audit] ${action} failed: ${error.code}`);
}

/** Maps a PostgreSQL / PostgREST error to a user message; details stay in server logs. */
export function dbErrorKey(error: { code?: string; message?: string }, scope: string): MessageKey {
  switch (error.code) {
    case '42501':
      return 'error.forbidden';
    case '23505':
      return 'error.alreadyMember';
    case '23503':
      return 'error.roleInUse';
    case '54000':
      return error.message?.includes('plan limit') ? 'error.planLimit' : 'error.orgLimit';
    case '22023':
      return error.message?.includes('invitation') ? 'error.invitationInvalid' : 'error.generic';
    default:
      console.error(`[db] ${scope} failed: ${error.code ?? 'unknown'}`);
      return 'error.generic';
  }
}
