import { t } from '@sc/shared';
import { Button, PillNav } from '@sc/ui';
import { Logo } from '@/components/logo';
import { signOutAction } from '@/lib/auth/actions';

const nav = [
  { href: '/app', label: t('nav.overview'), current: true },
  { href: '/app/members', label: t('nav.members'), disabled: true },
  { href: '/app/teams', label: t('nav.teams'), disabled: true },
  { href: '/app/finance', label: t('nav.finance'), disabled: true },
  { href: '/app/documents', label: t('nav.documents'), disabled: true },
];

export default function AppLayout({ children }: LayoutProps<'/app'>) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 px-4 py-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Logo href="/app" />
        <div className="order-3 w-full lg:order-none lg:w-auto">
          <PillNav items={nav} label="Navigation principale" />
        </div>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost">
            {t('auth.signOut')}
          </Button>
        </form>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
