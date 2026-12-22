import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { markNotificationsReadAction } from '@/lib/documents/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('notifications.title') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M10-01: in-app notifications of the current user (RLS: own rows only). */
export default async function NotificationsPage({ params }: PageProps<'/app/[orgId]/notifications'>) {
  const { orgId } = await params;
  const { supabase, org } = await getOrgContext(orgId);
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, payload, read_at, created_at')
    .eq('organization_id', org.id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error('notifications.load_failed');

  const text = (type: string, p: Record<string, string>) =>
    type === 'document.expiring'
      ? t('notification.document.expiring')
          .replace('{title}', p.title ?? '')
          .replace('{date}', dmy(p.expires_on ?? ''))
      : type.startsWith('network.connection_')
        ? t(`notification.${type}` as 'notification.network.connection_requested').replace('{org}', p.org_name ?? '')
        : type === 'compliance.due'
          ? `${t('notification.compliance.due').replace('{title}', p.title ?? '')} (${dmy(p.due_on ?? '')})`
          : type === 'legal.message'
            ? t('notification.legal.message').replace('{title}', p.subject ?? '')
            : type;

  return (
    <Card className="sc-stagger rounded-2xl p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {t('notifications.title')}
        </h1>
        {data.some((n) => !n.read_at) && (
          <ActionForm
            action={markNotificationsReadAction}
            fields={{ organizationId: org.id }}
            label={t('notifications.markRead')}
          />
        )}
      </div>
      {data.length === 0 ? (
        <p className="mt-6 text-app text-muted-strong">{t('notifications.empty')}</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {data.map((n) => {
            const p = n.payload as Record<string, string>;
            return (
              <li
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app aria-[current]:border-orange-500"
                aria-current={n.read_at ? undefined : 'true'}
              >
                <span className={n.read_at ? 'text-muted-strong' : 'font-semibold text-navy-900'}>
                  {text(n.type, p)}
                </span>
                {p.connection_id && (
                  <Link
                    href={`/app/${org.id}/network`}
                    className="inline-flex min-h-11 items-center text-link underline"
                  >
                    {t('network.title')}
                  </Link>
                )}
                {(p.item_id || p.request_id) && (
                  <Link
                    href={`/app/${org.id}/legal/${p.request_id ? `requests/${p.request_id}` : 'compliance'}`}
                    className="inline-flex min-h-11 items-center text-link underline"
                  >
                    {t('legal.title')}
                  </Link>
                )}
                {p.document_id && (
                  <Link
                    href={`/app/${org.id}/documents/${p.document_id}`}
                    className="inline-flex min-h-11 items-center text-link underline"
                  >
                    {t('documents.title')}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
