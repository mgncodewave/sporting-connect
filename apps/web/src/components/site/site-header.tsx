import Link from 'next/link';
import { t } from '@sc/shared';
import { PillNav } from '@sc/ui';
import { ActiveLink } from '@/components/active-link';
import { Logo } from '@/components/logo';
import { NavScroller } from '@/components/nav-scroller';
import { linkButton } from './link-button';

const nav = [
  { href: '/', label: t('site.nav.home'), exact: true },
  { href: '/fonctionnalites', label: t('site.nav.features') },
  { href: '/tarifs', label: t('site.nav.pricing') },
  { href: '/annuaire', label: t('site.nav.directory') },
  { href: '/contact', label: t('site.nav.contact') },
];

/** Public site header: logo, centred pill nav (scrolls on phones), account actions. */
export function SiteHeader({ authed }: { authed: boolean }) {
  return (
    <header className="sticky top-3 z-20 grid grid-cols-[auto_minmax(0,1fr)] items-center justify-between gap-3 lg:grid-cols-[1fr_auto_1fr]">
      <div className="w-fit rounded-full border border-glass-line bg-glass px-4 py-1 shadow-float backdrop-blur-md">
        <Logo />
      </div>
      <div className="col-span-full row-start-2 min-w-0 lg:col-span-1 lg:justify-self-center lg:col-start-2 lg:row-start-1">
        <NavScroller>
          <PillNav
            items={nav}
            label={t('site.nav.label')}
            renderLink={(it, className) => (
              <ActiveLink href={it.href} exact={it.exact} className={className}>
                {it.label}
              </ActiveLink>
            )}
          />
        </NavScroller>
      </div>
      <div className="flex justify-end gap-2">
        {authed ? (
          <Link href="/app" className={linkButton('dark')}>
            {t('site.mySpace')}
          </Link>
        ) : (
          <>
            <Link href="/login" className={linkButton('ghost', 'max-sm:px-4')}>
              {t('site.login')}
            </Link>
            <Link href="/signup" className={linkButton('primary', 'max-sm:px-4')}>
              {t('site.signup')}
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
