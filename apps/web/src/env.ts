import 'server-only';
import { z } from 'zod';

// Server-only configuration: nothing here is exposed to the browser (no NEXT_PUBLIC_*).
const schema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  // Secret key: only for temporary share links (lib/supabase/admin.ts). Optional: without it, links are disabled.
  SUPABASE_SECRET_KEY: z.string().min(20).optional(),
  // Subscription payments: HMAC secret shared with the Mobile Money aggregator. Optional: without it, the webhook refuses all.
  PAYMENT_WEBHOOK_SECRET: z.string().min(32).optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast at boot; list variable names only, never values.
  throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}`);
}
export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
