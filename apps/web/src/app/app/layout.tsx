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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Logo href="/app" />
        <div className="flex items-center gap-2">
          <Link
            href="/app/account"
            className="inline-flex min-h-11 items-center rounded-full px-4 text-app font-medium text-navy-900 hover:bg-surface"
          >
            {t('nav.account')}
          </Link>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost">
              {t('auth.signOut')}
            </Button>
          </form>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
