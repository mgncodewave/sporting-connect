import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { t, type OrganizationType } from '@sc/shared';
import { Card } from '@sc/ui';
import { CountUp } from '@/components/count-up';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('nav.overview') };

const primaryLink =
  'sc-shine inline-flex min-h-11 items-center justify-center rounded-full bg-navy-900 px-6 text-app font-semibold text-surface transition-transform duration-(--duration-fast) hover:bg-navy active:scale-95';

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect('/login');

  // RLS guarantees we only get rows the user may see.
  const [profileRes, orgsRes] = await Promise.all([
    supabase.from('profiles').select('first_name').maybeSingle(),
    supabase
      .from('organizations')
      .select('id, name, type')
      .order('name')
      .returns<{ id: string; name: string; type: OrganizationType }[]>(),
  ]);
  if (profileRes.error || orgsRes.error) throw new Error('dashboard.load_failed');

  const firstName = profileRes.data?.first_name || '';
  const orgs = orgsRes.data ?? [];

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="sc-glow-border relative overflow-hidden rounded-2xl p-8 sm:p-10">
        <span className="inline-flex items-center gap-2 rounded-full bg-canvas px-4 py-2 text-caption text-muted-strong">
          <span aria-hidden className="size-2 rounded-full bg-orange" /> {t('app.tagline')}
        </span>
        <h1 className="mt-6 font-heading text-display font-light leading-none tracking-tight text-navy-900 sm:text-[4rem]">
          {t('dashboard.welcome')}
          {firstName && (
            <>
              , <span className="sc-text-shimmer font-normal">{firstName}</span>
            </>
          )}
        </h1>
        <p className="mt-4 max-w-md text-body text-muted-strong">{t('dashboard.subtitle')}</p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <span className="flex size-20 shrink-0 animate-pop flex-col items-center justify-center rounded-full bg-navy-900 text-surface">
            <span className="font-heading text-h2 font-bold leading-none">
              <CountUp value={orgs.length} />
            </span>
            <span className="text-caption">org.</span>
          </span>
          <p className="text-app text-muted-strong">{t('dashboard.orgCount')}</p>
        </div>
      </Card>

      {/* Orange accent card (Mindora): navy text on orange, never white. */}
      <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl bg-linear-to-br from-orange-100 via-orange to-orange-600 p-8 shadow-level3 transition-transform duration-(--duration-base) hover:-translate-y-0.5">
        {/* Two looping waves: each path holds two identical periods and slides by half its width. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 overflow-hidden">
          <svg
            viewBox="0 0 400 60"
            preserveAspectRatio="none"
            className="absolute bottom-0 h-full w-[200%] animate-wave text-navy-900/15"
          >
            <path d="M0 40 C60 10 120 60 200 40 C260 10 320 60 400 40 V60 H0Z" fill="currentColor" />
          </svg>
          <svg
            viewBox="0 0 400 60"
            preserveAspectRatio="none"
            className="absolute bottom-0 h-3/4 w-[200%] animate-wave-slow text-surface/25"
          >
            <path d="M0 30 C70 55 130 5 200 30 C270 55 330 5 400 30 V60 H0Z" fill="currentColor" />
          </svg>
        </div>
        <p className="relative font-heading text-h2 font-light leading-tight text-navy-900">
          {t('dashboard.emptyHint')}
        </p>
        <Link href="/app/new" className={`${primaryLink} relative w-fit`}>
          {t('dashboard.create')}
        </Link>
      </div>

      <Card className="rounded-2xl lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <h2 className="text-h3 font-bold text-navy-900">{t('dashboard.myOrgs')}</h2>
        {orgs.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-center">
            <p className="font-medium text-ink">{t('dashboard.empty')}</p>
            <p className="mt-1 text-app text-muted-strong">{t('dashboard.emptyHint')}</p>
          </div>
        ) : (
          <ul className="sc-stagger mt-4 flex flex-col gap-2">
            {orgs.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/app/${o.id}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line bg-surface/60 px-4 py-3 transition-[transform,border-color] duration-(--duration-fast) hover:translate-x-1 hover:border-line-strong"
                >
                  <span className="font-medium text-ink">{o.name}</span>
                  <span className="rounded-full bg-navy-100 px-3 py-1 text-caption text-navy-900">
                    {t(`org.type.${o.type}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
