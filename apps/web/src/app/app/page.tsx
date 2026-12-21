import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('nav.overview') };

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect('/login');

  // RLS guarantees we only get rows the user may see.
  const [profileRes, orgsRes] = await Promise.all([
    supabase.from('profiles').select('first_name, last_name').maybeSingle(),
    supabase.from('organizations').select('id, name, type, status').order('name'),
  ]);
  if (profileRes.error || orgsRes.error) throw new Error('dashboard.load_failed');

  const firstName = profileRes.data?.first_name || '';
  const orgs = orgsRes.data ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="relative overflow-hidden rounded-2xl p-8 sm:p-10">
        <span className="inline-flex items-center gap-2 rounded-full bg-canvas px-4 py-2 text-caption text-muted-strong">
          <span aria-hidden className="size-2 rounded-full bg-orange" /> {t('app.tagline')}
        </span>
        <h1 className="mt-6 font-heading text-display font-extrabold leading-none text-navy-900">
          {t('dashboard.welcome')}
          {firstName && <>, {firstName}</>}
        </h1>
        <p className="mt-4 max-w-md text-body text-muted">Votre espace de gestion sportive.</p>
        <div className="mt-8 flex items-center gap-4">
          <span className="flex size-20 shrink-0 flex-col items-center justify-center rounded-full bg-navy-900 text-surface">
            <span className="font-heading text-h2 font-bold leading-none">{orgs.length}</span>
            <span className="text-caption">org.</span>
          </span>
          <p className="text-app text-muted">Organisations auxquelles vous appartenez</p>
        </div>
      </Card>

      <Card className="rounded-2xl">
        <h2 className="text-h3 font-bold text-navy-900">Mes organisations</h2>
        {orgs.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-center">
            <p className="font-medium text-ink">{t('dashboard.empty')}</p>
            <p className="mt-1 text-app text-muted">{t('dashboard.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {orgs.map((o) => (
              <li
                key={o.id}
                className="flex min-h-11 items-center justify-between rounded-lg border border-line px-4 py-3"
              >
                <span className="font-medium">{o.name}</span>
                <span className="rounded-full bg-navy-100 px-3 py-1 text-caption text-navy-900">{o.type}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
