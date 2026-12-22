import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { t } from '@sc/shared';
import { Button } from '@sc/ui';
import { Logo } from '@/components/logo';
import { OfflineBanner } from '@/components/offline';
import { signOutAction } from '@/lib/auth/actions';
import { getMfaState } from '@/lib/auth/mfa';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const iconProps = {
  'aria-hidden': true,
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function UserIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg {...iconProps}>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 17l-5-5 5-5M5 12h11" />
    </svg>
  );
}

export default async function AppLayout({ children }: LayoutProps<'/app'>) {
  // 2FA gate (M01-03): admins must enrol; anyone with a factor must pass the challenge.
  const state = await getMfaState(await createSupabaseServerClient());
  if (state.kind !== 'ok') {
    const path = (await headers()).get('x-pathname') ?? '/app';
    redirect(`/mfa?next=${encodeURIComponent(path)}`);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 px-4 py-6 lg:px-8">
      <header className="print:hidden sticky top-3 z-20 flex items-center justify-between gap-2 rounded-full border border-glass-line bg-glass px-4 py-1.5 shadow-float backdrop-blur-md">
        <Logo href="/app" />
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/app/account"
            aria-label={t('nav.account')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-app font-medium whitespace-nowrap text-navy-900 transition-colors hover:bg-surface sm:px-4"
          >
            <UserIcon />
            <span className="max-sm:sr-only">{t('nav.account')}</span>
          </Link>
          <form action={signOutAction}>
            <Button
              type="submit"
              variant="ghost"
              aria-label={t('auth.signOut')}
              className="min-w-11 gap-2 px-3 whitespace-nowrap sm:px-6"
            >
              <SignOutIcon />
              <span className="max-sm:sr-only">{t('auth.signOut')}</span>
            </Button>
          </form>
        </div>
      </header>
      <OfflineBanner />
      <main className="flex-1">{children}</main>
    </div>
  );
}
