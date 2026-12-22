import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SimpleForm } from '@/components/simple-form';
import { closeLegalRequestAction, sendLegalMessageAction } from '@/lib/legal/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.requests') };

export default async function LegalRequestPage({ params }: PageProps<'/app/[orgId]/legal/requests/[requestId]'>) {
  const { orgId, requestId } = await params;
  if (!uuidSchema.safeParse(requestId).success) notFound();
  const { supabase, userId, org, can } = await getOrgContext(orgId);
  if (!can('legal.write')) notFound();
  const [req, messages] = await Promise.all([
    supabase
      .from('legal_requests')
      .select('subject, description, status')
      .eq('id', requestId)
      .eq('organization_id', org.id)
      .maybeSingle(),
    supabase
      .from('legal_request_messages')
      .select('id, sender_id, body, sent_at')
      .eq('legal_request_id', requestId)
      .order('sent_at')
      .limit(200),
  ]);
  if (req.error || messages.error) throw new Error('legal.load_failed');
  if (!req.data) notFound();
  const q = req.data;
  const time = new Intl.DateTimeFormat(org.locale, { dateStyle: 'short', timeStyle: 'short', timeZone: org.timezone });

  return (
    <Card className="sc-stagger mx-auto w-full max-w-3xl rounded-2xl p-8">
      <Link
        href={`/app/${org.id}/legal/requests`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline"
      >
        ← {t('legal.back')}
      </Link>
      <p className="text-caption text-muted-strong">{t(`legal.status.${q.status}`)}</p>
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{q.subject}</h1>
      <p className="mt-2 whitespace-pre-line text-body text-ink">{q.description}</p>
      {messages.data.length === 0 ? (
        <p className="mt-6 text-app text-muted-strong">{t('legal.noMessages')}</p>
      ) : (
        <ol className="mt-6 flex flex-col gap-3" aria-label={t('legal.requests')}>
          {messages.data.map((m) => {
            const mine = m.sender_id === userId;
            return (
              <li
                key={m.id}
                className={`max-w-[85%] rounded-2xl p-3 text-app ${mine ? 'self-end bg-navy-900 text-surface' : 'self-start border border-line bg-surface text-ink'}`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-1 text-caption ${mine ? 'text-navy-100' : 'text-muted-strong'}`}>
                  {mine ? t('legal.you') : t('legal.expert')} · {time.format(new Date(m.sent_at))}
                </p>
              </li>
            );
          })}
        </ol>
      )}
      {q.status !== 'closed' && (
        <div className="mt-6 flex flex-col gap-4">
          <SimpleForm
            action={sendLegalMessageAction}
            fields={{ organizationId: org.id, requestId }}
            submit={t('legal.sendMessage')}
            className="grid grid-cols-[minmax(0,1fr)] gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="lm-body" className="text-app font-medium text-ink">
                {t('legal.message')}
              </label>
              <textarea
                id="lm-body"
                name="body"
                required
                maxLength={4000}
                rows={3}
                className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
              />
            </div>
          </SimpleForm>
          <ActionForm
            action={closeLegalRequestAction}
            fields={{ organizationId: org.id, requestId }}
            label={t('legal.close')}
          />
        </div>
      )}
    </Card>
  );
}
