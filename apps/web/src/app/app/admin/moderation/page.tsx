import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { moderatePostAction } from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('platform.moderation') };

interface Row {
  id: string;
  organization_name: string;
  title: string;
  body: string;
  reports: number;
  last_reason: string;
}

/** Reported network announcements, most reported first: hide, or dismiss the reports. */
export default async function AdminModerationPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_reported_posts');
  if (error) throw new Error('platform.load_failed');
  const rows = data as Row[];
  return (
    <Card className="flex flex-col gap-4 rounded-2xl">
      {rows.length === 0 && <p className="text-app text-muted-strong">{t('platform.none')}</p>}
      <ul className="flex flex-col gap-4">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-line p-4">
            <p className="text-caption text-muted-strong">
              {p.organization_name} · {t('platform.reports').replace('{n}', String(p.reports))}
            </p>
            <p className="text-app font-semibold text-navy-900">{p.title}</p>
            <p className="text-app whitespace-pre-line text-ink">{p.body}</p>
            <p className="text-caption text-muted-strong">
              {t('platform.lastReason')} {p.last_reason}
            </p>
            <div className="flex flex-wrap gap-2">
              <ActionForm
                action={moderatePostAction}
                fields={{ postId: p.id, hide: 'true' }}
                label={t('platform.hide')}
                variant="dark"
              />
              <ActionForm
                action={moderatePostAction}
                fields={{ postId: p.id, hide: 'false' }}
                label={t('platform.dismiss')}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
