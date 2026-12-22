import 'server-only';
import { createHash } from 'node:crypto';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { memoryLimited, WINDOW_MS } from './memory-limit';

/**
 * Shared across server instances (database counter, server-side secret key only).
 * Keys are hashed: e-mails and IPs never reach the table. Falls back to memory if the store is unreachable.
 */
export async function isRateLimited(key: string, max = 10): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc('hit_rate_limit', {
      p_key: createHash('sha256').update(key).digest('hex'),
      p_max: max,
      p_window_seconds: WINDOW_MS / 1000,
    });
    if (!error) return data === true;
    console.error(`[rate-limit] shared store failed: ${error.code}`);
  }
  return memoryLimited(key, max);
}
