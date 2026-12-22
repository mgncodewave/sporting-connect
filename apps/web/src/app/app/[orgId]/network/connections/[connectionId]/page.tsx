import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { SimpleForm } from '@/components/simple-form';
import { sendMessageAction } from '@/lib/network/actions';
import type { ConnectionRow } from '@/lib/network/types';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('conversation.title') };

/** M08-03: messages between two connected organizations (RLS: network managers of both sides only). */
export default async function ConversationPage({
  params,
}: PageProps<'/app/[orgId]/network/connections/[connectionId]'>) {
  const { orgId, connectionId } = await params;
  if (!uuidSchema.safeParse(connectionId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);
  if (!can('network.write')) notFound();
  const [connections, messages] = await Promise.all([
    supabase.rpc('list_connections', { p_org: org.id }),
    supabase
      .from('org_messages')
      .select('id, sender_org_id, body, created_at')
      .eq('connection_id', connectionId)
      .order('created_at')
      .limit(200),
  ]);
  if (connections.error || messages.error) throw new Error('network.load_failed');
  const connRows = (connections.data ?? []) as ConnectionRow[]; // untyped client: rows of the S6 function
  const conn = connRows.find((c) => c.id === connectionId && c.status === 'accepted');
  if (!conn) notFound();
  const time = new Intl.DateTimeFormat(org.locale, { dateStyle: 'short', timeStyle: 'short', timeZone: org.timezone });

  return (
    <Card className="sc-stagger mx-auto w-full max-w-3xl rounded-2xl p-8">
      <Link
        href={`/app/${org.id}/network`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline"
      >
        ← {t('network.back')}
      </Link>
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{conn.other_name}</h1>
      {messages.data.length === 0 ? (
        <p className="mt-6 text-app text-muted-strong">{t('conversation.empty')}</p>
      ) : (
        <ol className="mt-6 flex flex-col gap-3" aria-label={t('conversation.title')}>
          {messages.data.map((m) => {
            const mine = m.sender_org_id === org.id;
            return (
              <li
                key={m.id}
                className={`max-w-[85%] rounded-2xl p-3 text-app ${mine ? 'self-end bg-navy-900 text-surface' : 'self-start border border-line bg-surface text-ink'}`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-1 text-caption ${mine ? 'text-navy-100' : 'text-muted-strong'}`}>
                  {mine ? org.short_name || org.name : conn.other_name} · {time.format(new Date(m.created_at))}
                </p>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-6">
        <SimpleForm
          action={sendMessageAction}
          fields={{ organizationId: org.id, connectionId }}
          submit={t('conversation.send')}
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-body" className="text-app font-medium text-ink">
              {t('conversation.message')}
            </label>
            <textarea
              id="m-body"
              name="body"
              required
              maxLength={2000}
              rows={3}
              className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
            />
          </div>
        </SimpleForm>
      </div>
    </Card>
  );
}
