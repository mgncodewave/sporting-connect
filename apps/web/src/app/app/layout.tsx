import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { t } from '@sc/shared';
import { Button } from '@sc/ui';
import { Logo } from '@/components/logo';
import { signOutAction } from '@/lib/auth/actions';
import { getMfaState } from '@/lib/auth/mfa';
import { createSupabaseServerClient } from '@/lib/supabase/server';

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
            className="inline-flex min-h-11 items-center rounded-full px-3 text-app font-medium whitespace-nowrap sm:px-4 text-navy-900 transition-colors hover:bg-surface"
          >
            {t('nav.account')}
          </Link>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" className="px-4 whitespace-nowrap sm:px-6">
              {t('auth.signOut')}
            </Button>
          </form>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
