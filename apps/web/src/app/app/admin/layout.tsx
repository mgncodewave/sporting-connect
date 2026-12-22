import { notFound } from 'next/navigation';
import { t } from '@sc/shared';
import { ActiveLink } from '@/components/active-link';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Platform back-office: platform admins with 2FA only (checked again by every database function). */
export default async function AdminLayout({ children }: LayoutProps<'/app/admin'>) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('am_i_platform_admin');
  if (error || data !== true) notFound();
  const tabs = [
    { href: '/app/admin', label: t('platform.orgs'), exact: true },
    { href: '/app/admin/privacy', label: t('platform.privacy') },
    { href: '/app/admin/moderation', label: t('platform.moderation') },
    { href: '/app/admin/legal', label: t('platform.legal') },
    { href: '/app/admin/contact', label: t('platform.contact') },
  ];
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('platform.title')}</h1>
      <nav aria-label={t('platform.title')} className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <ActiveLink
            key={tab.href}
            href={tab.href}
            exact={tab.exact}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-app font-semibold text-navy-900 transition-transform active:scale-95 aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
          >
            {tab.label}
          </ActiveLink>
        ))}
      </nav>
      {children}
    </div>
  );
}
