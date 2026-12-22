import { z } from 'zod';
import { env } from '@/env';
import { validSignature } from '@/lib/billing/signature';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const MAX_BYTES = 10_000;
const eventSchema = z.object({
  invoice_id: z.uuid(),
  provider_ref: z.string().trim().min(1).max(120),
  amount: z.number().positive(),
  status: z.enum(['success', 'failed', 'pending']),
});

/**
 * Subscription payment notification from the Mobile Money aggregator.
 * shortcut: generic signed JSON (header x-sc-signature, HMAC-SHA256 of the body); map to the chosen aggregator's
 * real format and signature scheme once it is selected.
 */
export async function POST(request: Request) {
  const secret = env.PAYMENT_WEBHOOK_SECRET;
  const admin = createSupabaseAdminClient();
  if (!secret || !admin) return new Response(null, { status: 503 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return new Response(null, { status: 413 });
  const raw = await request.text();
  if (raw.length > MAX_BYTES) return new Response(null, { status: 413 });
  if (!validSignature(raw, request.headers.get('x-sc-signature'), secret)) return new Response(null, { status: 401 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) return new Response(null, { status: 400 });
  if (parsed.data.status !== 'success') return new Response(null, { status: 204 });

  const { error } = await admin.rpc('record_platform_payment', {
    p_invoice: parsed.data.invoice_id,
    p_method: 'mobile_money',
    p_provider_ref: parsed.data.provider_ref,
    p_amount: parsed.data.amount,
  });
  if (error) {
    console.error(`[billing] payment not recorded: ${error.code}`);
    return new Response(null, { status: error.code === '22023' ? 422 : 500 });
  }
  return new Response(null, { status: 204 });
}
