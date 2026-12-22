import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/env';

/**
 * Bypasses RLS: use ONLY to sign the file of a share link that the database has already validated
 * (resolve_document_share), and to count attempts in the shared rate limiter (hit_rate_limit).
 * Never pass anything else through this client.
 */
export function createSupabaseAdminClient() {
  if (!env.SUPABASE_SECRET_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
