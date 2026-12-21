import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeNextPath, t } from '@sc/shared';
import { Alert } from '@sc/ui';
import { AuthShell } from '@/components/auth-shell';
import { MfaForm } from '@/components/mfa-form';
import { getMfaState } from '@/lib/auth/mfa';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('mfa.title') };

/** M01-03: TOTP enrolment (mandatory for admins, optional otherwise) and login challenge. */
export default async function MfaPage({ searchParams }: PageProps<'/mfa'>) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const supabase = await createSupabaseServerClient();
  const state = await getMfaState(supabase);

  if (state.kind === 'challenge') {
    return (
      <AuthShell title={t('mfa.title')}>
        <p className="mb-4 text-body text-muted-strong">{t('mfa.challengeIntro')}</p>
        <MfaForm factorId={state.factorId} next={next} mode="challenge" />
      </AuthShell>
    );
  }

  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error('mfa.list_failed');
  if (state.kind === 'ok' && (!sp.setup || factors.totp.length > 0)) {
    if (!sp.setup) redirect(next);
    return (
      <AuthShell title={t('mfa.title')}>
        <Alert tone="success">{t('mfa.enabled')}</Alert>
      </AuthShell>
    );
  }

  // Drop abandoned, never-verified enrolments before creating a fresh one.
  await Promise.all(
    factors.all.filter((f) => f.status === 'unverified').map((f) => supabase.auth.mfa.unenroll({ factorId: f.id })),
  );
  const { data: enrol, error: enrolError } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Sporting Connect',
  });
  if (enrolError) throw new Error('mfa.enroll_failed');

  const required = state.kind === 'enroll' && state.required;
  return (
    <AuthShell title={t('mfa.title')}>
      <div className="flex flex-col gap-4">
        <Alert tone="info">{required ? t('mfa.requiredAdmin') : t('mfa.optional')}</Alert>
        <p className="text-body text-muted-strong">{t('mfa.enrollIntro')}</p>
        {/* QR code is an SVG data URI returned by Supabase Auth (img-src allows data:). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrol.totp.qr_code}
          alt={t('mfa.qrAlt')}
          width={180}
          height={180}
          className="self-center rounded-lg bg-surface p-2"
        />
        <p className="text-caption text-muted-strong">
          {t('mfa.secret')} :{' '}
          <code data-testid="totp-secret" className="break-all font-mono text-ink">
            {enrol.totp.secret}
          </code>
        </p>
        <MfaForm factorId={enrol.id} next={next} mode="enroll" />
      </div>
    </AuthShell>
  );
}
