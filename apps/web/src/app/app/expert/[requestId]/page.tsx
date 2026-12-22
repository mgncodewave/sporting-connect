import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SimpleForm } from '@/components/simple-form';
import { expertMessageAction, expertStatusAction } from '@/lib/platform/actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('expert.title') };

/** One assigned request: RLS lets only the assigned expert (and the club's legal managers) read it. */
export default async function ExpertRequestPage({ params }: PageProps<'/app/expert/[requestId]'>) {
  const { requestId } = await params;
  if (!uuidSchema.safeParse(requestId).success) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  const [req, messages] = await Promise.all([
    supabase.from('legal_requests').select('subject, description, status').eq('id', requestId).maybeSingle(),
    supabase
      .from('legal_request_messages')
      .select('id, sender_id, body, sent_at')
      .eq('legal_request_id', requestId)
      .order('sent_at')
      .limit(200),
  ]);
  if (req.error || messages.error) throw new Error('expert.load_failed');
  if (!req.data) notFound();
  const q = req.data;
  const time = new Intl.DateTimeFormat('fr', { dateStyle: 'short', timeStyle: 'short' });

  return (
    <Card className="mx-auto w-full max-w-3xl rounded-2xl p-8">
      <Link href="/app/expert" className="inline-flex min-h-11 items-center text-app text-link hover:underline">
        ← {t('expert.title')}
      </Link>
      <p className="text-caption text-muted-strong">{t(`legal.status.${q.status}` as 'legal.status.open')}</p>
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{q.subject}</h1>
      <p className="mt-2 whitespace-pre-line text-body text-ink">{q.description}</p>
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
                {mine ? t('legal.you') : t('expert.club')} · {time.format(new Date(m.sent_at))}
              </p>
            </li>
          );
        })}
      </ol>
      {q.status !== 'closed' && (
        <div className="mt-6 flex flex-col gap-4">
          <SimpleForm
            action={expertMessageAction}
            fields={{ requestId }}
            submit={t('legal.sendMessage')}
            className="grid grid-cols-[minmax(0,1fr)] gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="em-body" className="text-app font-medium text-ink">
                {t('legal.message')}
              </label>
              <textarea
                id="em-body"
                name="body"
                required
                maxLength={4000}
                rows={4}
                className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
              />
            </div>
          </SimpleForm>
          <div className="flex flex-wrap gap-2">
            {q.status === 'open' && (
              <ActionForm
                action={expertStatusAction}
                fields={{ requestId, status: 'in_progress' }}
                label={t('expert.start')}
              />
            )}
            {q.status !== 'answered' && (
              <ActionForm
                action={expertStatusAction}
                fields={{ requestId, status: 'answered' }}
                label={t('expert.answered')}
                variant="dark"
              />
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
