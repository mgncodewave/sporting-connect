import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { t } from '@sc/shared';
import { Alert } from '@sc/ui';
import { AuthShell } from '@/components/auth-shell';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { clientKey } from '@/lib/forms';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('share.link'), robots: { index: false, follow: false } };

/**
 * M07-05: temporary share link. The database validates the token (hash, expiry, revocation) and logs
 * the access; only then is the file signed for 5 minutes with the server-only key.
 */
export default async function SharePage({ params }: PageProps<'/share/[token]'>) {
  const { token } = await params;
  const admin = createSupabaseAdminClient();
  let message: 'share.invalid' | 'share.disabled' | 'error.rateLimited' = 'share.invalid';
  if (!admin) message = 'share.disabled';
  else if (await isRateLimited(await clientKey('share-open'), 30)) message = 'error.rateLimited';
  else if (/^[0-9a-f]{64}$/.test(token)) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.rpc('resolve_document_share', { p_token: token });
    const doc = data?.[0];
    if (doc) {
      const { data: signed, error } = await admin.storage
        .from('documents')
        .createSignedUrl(doc.storage_path, 300, { download: doc.original_name });
      if (signed) redirect(signed.signedUrl);
      console.error(`[storage] share sign failed: ${error?.name ?? 'unknown'}`);
    }
  }
  return (
    <AuthShell title={t('share.link')}>
      <Alert tone="error">{t(message)}</Alert>
    </AuthShell>
  );
}
