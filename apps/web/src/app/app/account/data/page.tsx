import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { t, type ConsentPurpose } from '@sc/shared';
import { Card } from '@sc/ui';
import { ConsentList } from '@/components/consent-list';
import { SimpleForm } from '@/components/simple-form';
import { requestErasureAction } from '@/lib/stats/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

// Route handler (file download), not a page: a plain link, not <Link>.
const EXPORT_URL = '/app/account/data/export';

export const metadata: Metadata = { title: t('privacy.title') };

interface RecordRow {
  member_id: string;
  organization_name: string;
  member_number: string;
  purpose: ConsentPurpose | null;
  granted_at: string | null;
}

/** My data: consents on my member records, export (right of access) and erasure request. */
export default async function MyDataPage() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect('/login');
  const [records, open] = await Promise.all([
    supabase.rpc('my_member_records'),
    supabase.from('privacy_requests').select('created_at').eq('status', 'open').maybeSingle(),
  ]);
  if (records.error || open.error) throw new Error('privacy.load_failed');

  const members = new Map<string, { org: string; number: string; active: Partial<Record<ConsentPurpose, string>> }>();
  for (const r of records.data as RecordRow[]) {
    const m = members.get(r.member_id) ?? { org: r.organization_name, number: r.member_number, active: {} };
    if (r.purpose && r.granted_at) m.active[r.purpose] = r.granted_at;
    members.set(r.member_id, m);
  }

  return (
    <Card className="mx-auto flex max-w-2xl flex-col gap-8 rounded-2xl p-6 sm:p-10">
      <div>
        <Link href="/app/account" className="inline-flex min-h-11 items-center text-app text-link hover:underline">
          ← {t('account.title')}
        </Link>
        <h1 className="text-h1 font-bold text-navy-900">{t('privacy.title')}</h1>
        <p className="mt-2 text-app text-muted-strong">{t('privacy.intro')}</p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-h3 font-bold text-navy-900">{t('consent.title')}</h2>
        {members.size === 0 && <p className="text-app text-muted-strong">{t('privacy.noRecord')}</p>}
        {[...members].map(([id, m]) => (
          <div key={id} className="flex flex-col gap-3">
            <p className="text-app font-semibold text-navy-900">
              {m.org} · <span className="tabular-nums">{m.number}</span>
            </p>
            <ConsentList memberId={id} active={m.active} editable />
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-bold text-navy-900">{t('privacy.exportTitle')}</h2>
        <p className="text-app text-muted-strong">{t('privacy.exportHint')}</p>
        <a
          href={EXPORT_URL}
          download
          className="inline-flex min-h-11 w-fit items-center rounded-full bg-navy-900 px-5 text-app font-semibold text-surface hover:bg-navy"
        >
          {t('privacy.export')}
        </a>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-bold text-navy-900">{t('privacy.erasureTitle')}</h2>
        <p className="text-app text-muted-strong">{t('privacy.erasureHint')}</p>
        {open.data ? (
          <p role="status" className="rounded-xl bg-orange-100 p-4 text-app text-orange-strong">
            {t('privacy.erasurePending')}
          </p>
        ) : (
          <SimpleForm
            action={requestErasureAction}
            fields={{}}
            submit={t('privacy.erasure')}
            className="grid gap-4"
            variant="ghost"
          >
            <label htmlFor="erasure-msg" className="text-app font-semibold text-ink">
              {t('privacy.erasureMessage')}
            </label>
            <textarea
              id="erasure-msg"
              name="message"
              maxLength={1000}
              rows={3}
              className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
            />
          </SimpleForm>
        )}
      </section>
    </Card>
  );
}
