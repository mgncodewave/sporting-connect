'use server';

import { contactSchema } from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { clientKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

/** Public contact form: validated, rate limited per client, stored for the platform back-office. */
export async function sendContactAction(_prev: FormState, form: FormData): Promise<FormState> {
  // Honeypot: people never see this field; a bot that fills it gets a silent "sent".
  if (field(form, 'website')) return { success: 'contact.sent' };
  const parsed = contactSchema.safeParse({
    name: field(form, 'name'),
    email: field(form, 'email'),
    organization: field(form, 'organization'),
    message: field(form, 'message'),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(await clientKey('contact'), 5)) return { error: 'error.rateLimited' };

  const admin = createSupabaseAdminClient();
  if (!admin) {
    console.error('[contact] SUPABASE_SECRET_KEY missing: message not stored');
    return { error: 'error.generic' };
  }
  const { error } = await admin.rpc('submit_contact_message', {
    p_name: parsed.data.name,
    p_email: parsed.data.email,
    p_organization: parsed.data.organization,
    p_message: parsed.data.message,
  });
  if (error) {
    console.error(`[contact] submit failed: ${error.code ?? 'unknown'}`);
    return { error: 'error.generic' };
  }
  return { success: 'contact.sent' };
}
