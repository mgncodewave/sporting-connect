import type { Metadata } from 'next';
import { POST_TYPES, t } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createPostAction, deletePostAction, reportPostAction } from '@/lib/network/actions';
import type { FeedRow } from '@/lib/network/types';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('network.posts') };

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M08-04: network feed, our announcements, reporting. */
export default async function PostsPage({ params }: PageProps<'/app/[orgId]/network/posts'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());
  const canWrite = can('network.write');
  const [feed, mine, disciplines] = await Promise.all([
    supabase.rpc('list_network_posts', {}),
    supabase
      .from('network_posts')
      .select('id, title, post_type, status, expires_on')
      .eq('organization_id', org.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('disciplines').select('id, code, name').order('name'),
  ]);
  if (feed.error || mine.error || disciplines.error) throw new Error('network.load_failed');
  const feedRows = (feed.data ?? []) as FeedRow[]; // untyped client: rows of the S6 function
  const dname = new Map(disciplines.data.map((d) => [d.code, d.name]));
  const others = feedRows.filter((p) => p.organization_id !== org.id);

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {t('network.posts')}
        </h1>
        {others.length === 0 ? (
          <p className="mt-6 text-app text-muted-strong">{t('post.empty')}</p>
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {others.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-line p-4 text-app">
                <span className="text-caption font-semibold text-orange-strong">
                  {t(`postType.${p.post_type}`)}
                  {p.discipline_code && ` · ${dname.get(p.discipline_code) ?? p.discipline_code}`}
                </span>
                <span className="text-h3 font-bold text-navy-900">{p.title}</span>
                <p className="whitespace-pre-line text-ink">{p.body}</p>
                <span className="text-caption text-muted-strong">
                  {p.org_name} · {t('post.until')} {dmy(p.expires_on)}
                </span>
                <details>
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-caption text-link underline">
                    {t('report.action')}
                  </summary>
                  <ActionForm
                    action={reportPostAction}
                    fields={{ organizationId: org.id, postId: p.id }}
                    label={t('report.action')}
                  >
                    <TextField id={`r-${p.id}`} name="reason" required label={t('report.reason')} maxLength={300} />
                  </ActionForm>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canWrite && (
        <div className="flex flex-col gap-6">
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('post.new')}</h2>
            <SimpleForm
              action={createPostAction}
              fields={{ organizationId: org.id, today }}
              submit={t('post.publish')}
              className="grid grid-cols-[minmax(0,1fr)] gap-4"
            >
              <SelectField id="p-type" name="postType" label={t('post.type')} defaultValue="friendly">
                {POST_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`postType.${v}`)}
                  </option>
                ))}
              </SelectField>
              <TextField id="p-title" name="title" required label={t('post.title')} maxLength={120} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="p-body" className="text-app font-medium text-ink">
                  {t('post.body')}
                </label>
                <textarea
                  id="p-body"
                  name="body"
                  required
                  maxLength={2000}
                  rows={4}
                  className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
                />
              </div>
              <SelectField id="p-disc" name="disciplineId" label={t('network.discipline')} defaultValue="">
                <option value="">{t('network.any')}</option>
                {disciplines.data.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </SelectField>
              <TextField id="p-exp" name="expiresOn" type="date" required min={today} label={t('post.expiresOn')} />
            </SimpleForm>
          </Card>
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('post.mine')}</h2>
            {mine.data.length === 0 ? (
              <p className="text-app text-muted-strong">{t('post.empty')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {mine.data.map((p) => (
                  <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-line p-3 text-app">
                    <span className="font-semibold text-navy-900">{p.title}</span>
                    <span className="text-caption text-muted-strong">
                      {p.status === 'hidden' ? t('post.hidden') : `${t('post.until')} ${dmy(p.expires_on)}`}
                    </span>
                    <ActionForm
                      action={deletePostAction}
                      fields={{ organizationId: org.id, postId: p.id }}
                      label={t('post.delete')}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
