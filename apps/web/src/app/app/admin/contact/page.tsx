import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { SimpleForm } from '@/components/simple-form';
import { handleContactAction } from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('platform.contact') };

interface Row {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  message: string;
  created_at: string;
  handled_at: string | null;
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** Messages from the public contact form: open ones first. */
export default async function AdminContactPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_contact_messages');
  if (error) throw new Error('platform.load_failed');
  const rows = data as Row[]; // untyped client: rows of admin_contact_messages
  return (
    <Card className="flex flex-col gap-4 rounded-2xl">
      <p className="text-app text-muted-strong">{t('platform.contactHint')}</p>
      {rows.length === 0 && <p className="text-app text-muted-strong">{t('platform.none')}</p>}
      <ul className="flex flex-col gap-4">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-xl border border-line p-4">
            <p className="text-app font-semibold text-navy-900">
              {r.name}
              {r.organization && <span className="font-normal"> · {r.organization}</span>}{' '}
              <span className="font-normal text-muted-strong">· {dmy(r.created_at)}</span>
            </p>
            <a
              href={`mailto:${r.email}`}
              className="inline-flex min-h-11 w-fit items-center text-app text-link underline"
            >
              {r.email}
            </a>
            <p className="text-app whitespace-pre-line text-ink">{r.message}</p>
            {r.handled_at ? (
              <p className="w-fit rounded-full bg-success-100 px-3 py-1 text-caption font-semibold text-success-strong">
                {t('platform.contactHandled')} · {dmy(r.handled_at)}
              </p>
            ) : (
              <SimpleForm
                action={handleContactAction}
                fields={{ messageId: r.id }}
                submit={t('platform.contactHandle')}
                variant="ghost"
                className="grid gap-3"
              />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
