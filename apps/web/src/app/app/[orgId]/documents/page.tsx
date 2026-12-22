import type { Metadata } from 'next';
import Link from 'next/link';
import { CONFIDENTIALITY, DOC_TYPES, EXPIRY_ALERT_DAYS, FOLDER_CATEGORIES, t } from '@sc/shared';
import { Alert, Card, TextField } from '@sc/ui';
import { FileField } from '@/components/file-field';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { createFolderAction, uploadDocumentAction } from '@/lib/documents/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('documents.title') };

interface Doc {
  id: string;
  title: string;
  doc_type: string;
  confidentiality: string;
  tags: string[];
  expires_on: string | null;
  updated_at: string;
  document_folders: { name: string } | null;
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M07-01 to M07-03, M07-06 (title and tags), M07-07 badges. */
export default async function DocumentsPage({ params, searchParams }: PageProps<'/app/[orgId]/documents'>) {
  const { orgId } = await params;
  const sp = await searchParams;
  const { supabase, org, can } = await getOrgContext(orgId);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: org.timezone }).format(new Date());
  const soon = new Date(Date.parse(today) + EXPIRY_ALERT_DAYS * 86_400_000).toISOString().slice(0, 10);
  const folderId = typeof sp.folder === 'string' && /^[0-9a-f-]{36}$/.test(sp.folder) ? sp.folder : '';
  // Search: letters, digits, spaces and dashes only (safe inside PostgREST filters).
  const q =
    typeof sp.q === 'string'
      ? sp.q
          .replace(/[^\p{L}\p{N} -]/gu, '')
          .trim()
          .slice(0, 60)
      : '';

  let query = supabase
    .from('documents')
    .select('id, title, doc_type, confidentiality, tags, expires_on, updated_at, document_folders(name)')
    .eq('organization_id', org.id)
    .order('updated_at', { ascending: false })
    .limit(100);
  if (folderId) query = query.eq('folder_id', folderId);
  if (q) query = query.or(`title.ilike.%${q}%,tags.cs.{${q.toLowerCase()}}`);

  const canWrite = can('documents.write');
  const [docs, folders, members] = await Promise.all([
    query.overrideTypes<Doc[], { merge: false }>(),
    supabase.from('document_folders').select('id, name, category').eq('organization_id', org.id).order('name'),
    canWrite && can('members.read')
      ? supabase
          .from('members')
          .select('id, first_name, last_name')
          .eq('organization_id', org.id)
          .order('last_name')
          .limit(1000)
      : null,
  ]);
  if (docs.error || folders.error) throw new Error('documents.load_failed');
  const base = `/app/${org.id}/documents`;

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-6">
        <Card className="rounded-2xl p-8">
          <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
            {t('documents.title')}
          </h1>
          <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
            {folderId && <input type="hidden" name="folder" value={folderId} />}
            <TextField id="d-q" name="q" type="search" defaultValue={q} label={t('documents.search')} />
          </form>
          <nav aria-label={t('document.folder')} className="mt-4 flex flex-wrap gap-2">
            {[{ id: '', name: t('documents.allFolders') }, ...folders.data].map((f) => (
              <Link
                key={f.id || 'all'}
                href={f.id ? `${base}?folder=${f.id}` : base}
                aria-current={f.id === folderId ? 'page' : undefined}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-app aria-[current]:border-navy-900 aria-[current]:bg-navy-900 aria-[current]:text-surface"
              >
                {f.name}
              </Link>
            ))}
          </nav>
        </Card>
        {!canWrite && <Alert tone="info">{t('documents.readOnly')}</Alert>}
        <Card className="rounded-2xl">
          {docs.data.length === 0 ? (
            <p className="text-app text-muted-strong">{t('documents.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {docs.data.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`${base}/${d.id}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app hover:bg-canvas"
                  >
                    <span className="min-w-0">
                      <span className="font-semibold text-navy-900">{d.title}</span>
                      <span className="block text-caption text-muted-strong">
                        {t(`docType.${d.doc_type}`)}
                        {d.document_folders && ` · ${d.document_folders.name}`} ·{' '}
                        {t(`confidentiality.${d.confidentiality}`)}
                        {d.tags.length > 0 && ` · ${d.tags.map((tag) => `#${tag}`).join(' ')}`}
                      </span>
                    </span>
                    {d.expires_on &&
                      (d.expires_on < today ? (
                        <span className="rounded-full bg-error-100 px-3 py-1 text-caption font-semibold text-error-strong">
                          {t('documents.expired')}
                        </span>
                      ) : d.expires_on <= soon ? (
                        <span className="rounded-full bg-orange-100 px-3 py-1 text-caption font-semibold text-orange-strong">
                          {t('documents.expiresSoon')} · {dmy(d.expires_on)}
                        </span>
                      ) : (
                        <span className="text-caption text-muted-strong">{dmy(d.expires_on)}</span>
                      ))}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {canWrite && (
        <div className="flex flex-col gap-6">
          <Card className="rounded-2xl">
            <h2 className="mb-2 text-h3 font-bold text-navy-900">{t('documents.upload')}</h2>
            <p className="mb-4 text-caption text-muted-strong">{t('documents.pendingHint')}</p>
            <SimpleForm
              action={uploadDocumentAction}
              fields={{ organizationId: org.id }}
              submit={t('documents.upload')}
              className="grid gap-4"
            >
              <FileField id="d-file" />
              <TextField id="d-title" name="title" required label={t('document.docTitle')} />
              <SelectField id="d-folder" name="folderId" label={t('document.folder')} defaultValue={folderId}>
                <option value="">{t('document.noFolder')}</option>
                {folders.data.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </SelectField>
              <SelectField id="d-type" name="docType" label={t('document.type')} defaultValue="other">
                {DOC_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`docType.${v}`)}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="d-conf"
                name="confidentiality"
                label={t('document.confidentiality')}
                defaultValue="staff"
              >
                {CONFIDENTIALITY.map((v) => (
                  <option key={v} value={v}>
                    {t(`confidentiality.${v}`)}
                  </option>
                ))}
              </SelectField>
              {members?.data && (
                <SelectField id="d-member" name="memberId" label={t('document.member')} defaultValue="">
                  <option value="">{t('document.noMember')}</option>
                  {members.data.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.last_name} {m.first_name}
                    </option>
                  ))}
                </SelectField>
              )}
              <TextField id="d-tags" name="tags" label={t('document.tags')} />
              <TextField id="d-exp" name="expiresOn" type="date" label={t('document.expiresOn')} />
            </SimpleForm>
          </Card>
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('folder.new')}</h2>
            <SimpleForm
              action={createFolderAction}
              fields={{ organizationId: org.id }}
              submit={t('folder.create')}
              variant="dark"
              className="grid gap-4"
            >
              <TextField id="f-name" name="name" required label={t('folder.name')} />
              <SelectField id="f-cat" name="category" label={t('folder.category')}>
                {FOLDER_CATEGORIES.map((v) => (
                  <option key={v} value={v}>
                    {t(`folderCategory.${v}`)}
                  </option>
                ))}
              </SelectField>
            </SimpleForm>
          </Card>
        </div>
      )}
    </div>
  );
}
