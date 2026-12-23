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
  // Public site: canonical URLs, sitemap and social previews (e.g. https://sporting-connect-web.example.workers.dev).
  SITE_URL: z.url().optional(),
  // Google Search Console HTML-tag verification code (public by design, not a secret).
  GOOGLE_SITE_VERIFICATION: z
    .string()
    .regex(/^[\w-]{10,100}$/)
    .optional(),
  // Cloudflare Web Analytics site token (public by design: it ends up in the beacon script), loaded after consent only.
  CF_ANALYTICS_TOKEN: z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast at boot; list variable names only, never values.
  throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}`);
}
export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
