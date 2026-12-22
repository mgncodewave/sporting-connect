import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('expert.title') };

interface Row {
  id: string;
  organization_name: string;
  subject: string;
  status: string;
  priority: string;
  opened_at: string;
}

/** M09-04 expert side: the requests assigned to me (the database returns nothing to anyone else). */
export default async function ExpertPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('my_expert_requests');
  if (error) throw new Error('expert.load_failed');
  const rows = data as Row[];
  return (
    <Card className="mx-auto flex max-w-3xl flex-col gap-4 rounded-2xl p-6 sm:p-10">
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{t('expert.title')}</h1>
      {rows.length === 0 && <p className="text-app text-muted-strong">{t('expert.none')}</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link
              href={`/app/expert/${r.id}`}
              className="flex min-h-14 flex-col justify-center rounded-xl border border-line p-3 hover:border-line-strong"
            >
              <span className="text-app font-semibold text-navy-900">{r.subject}</span>
              <span className="text-caption text-muted-strong">
                {r.organization_name} · {t(`legal.status.${r.status}` as 'legal.status.open')} ·{' '}
                {t(`legal.priority.${r.priority}` as 'legal.priority.normal')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
