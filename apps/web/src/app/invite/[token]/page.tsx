import type { Metadata } from 'next';
import { inviteTokenSchema, t } from '@sc/shared';
import { Alert } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { AuthShell } from '@/components/auth-shell';
import { acceptInvitationAction } from '@/lib/org/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('invite.title'), referrer: 'no-referrer' };

type Status = 'valid' | 'expired' | 'used' | 'revoked' | 'not_found' | 'wrong_account';

export default async function InvitePage({ params }: PageProps<'/invite/[token]'>) {
  const { token } = await params;
  let preview: { organization_name: string | null; role_name: string | null; status: Status } = {
    organization_name: null,
    role_name: null,
    status: 'not_found',
  };
  if (inviteTokenSchema.safeParse(token).success) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('get_invitation', { p_token: token }).single<typeof preview>();
    if (error) throw new Error('invite.load_failed');
    preview = data;
  }

  return (
    <AuthShell title={t('invite.title')}>
      {preview.status === 'valid' ? (
        <div className="flex flex-col gap-6">
          <p className="text-body text-ink">
            {t('invite.intro')} <strong className="text-navy-900">{preview.organization_name}</strong>{' '}
            {t('invite.asRole')} <strong className="text-navy-900">{preview.role_name}</strong>.
          </p>
          <ActionForm action={acceptInvitationAction} fields={{ token }} label={t('invite.accept')} variant="primary" />
        </div>
      ) : (
        <Alert tone="error">{t(`invite.status.${preview.status}`)}</Alert>
      )}
    </AuthShell>
  );
}
