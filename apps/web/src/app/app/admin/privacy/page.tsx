import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { SimpleForm } from '@/components/simple-form';
import { resolvePrivacyAction } from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('platform.privacy') };

interface Row {
  id: string;
  email: string;
  message: string | null;
  created_at: string;
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** Right to erasure: accept (anonymise the account) or reject with a reason. */
export default async function AdminPrivacyPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_privacy_requests');
  if (error) throw new Error('platform.load_failed');
  const rows = data as Row[];
  return (
    <Card className="flex flex-col gap-4 rounded-2xl">
      <p className="text-app text-muted-strong">{t('platform.privacyHint')}</p>
      {rows.length === 0 && <p className="text-app text-muted-strong">{t('platform.none')}</p>}
      <ul className="flex flex-col gap-4">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
            <p className="text-app font-semibold text-navy-900">
              {r.email} <span className="font-normal text-muted-strong">· {dmy(r.created_at)}</span>
            </p>
            {r.message && <p className="text-app whitespace-pre-line text-ink">{r.message}</p>}
            <SimpleForm
              action={resolvePrivacyAction}
              fields={{ requestId: r.id }}
              submit={t('platform.apply')}
              className="grid gap-3"
              variant="dark"
            >
              <fieldset className="flex flex-wrap gap-4 text-app text-ink">
                <legend className="sr-only">{t('platform.decision')}</legend>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="decision" value="accept" required className="size-5 accent-navy-900" />
                  {t('platform.erase')}
                </label>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="decision" value="reject" className="size-5 accent-navy-900" />
                  {t('platform.reject')}
                </label>
              </fieldset>
              <label className="flex min-h-11 items-center gap-2 text-app text-ink">
                <input type="checkbox" name="confirm" className="size-5 accent-navy-900" />
                {t('platform.eraseConfirm')}
              </label>
              <label htmlFor={`note-${r.id}`} className="text-app font-medium text-ink">
                {t('platform.note')}
              </label>
              <textarea
                id={`note-${r.id}`}
                name="note"
                maxLength={1000}
                rows={2}
                className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
              />
            </SimpleForm>
          </li>
        ))}
      </ul>
    </Card>
  );
}
