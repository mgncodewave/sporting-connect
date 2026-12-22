import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { ActionForm } from '@/components/action-form';
import { FileField } from '@/components/file-field';
import { SelectField } from '@/components/select-field';
import { ShareLinkForm } from '@/components/share-link-form';
import { SimpleForm } from '@/components/simple-form';
import {
  addVersionAction,
  deleteDocumentAction,
  reviewVersionAction,
  revokeShareAction,
  shareWithRoleAction,
} from '@/lib/documents/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('documents.title') };

interface DocRow {
  id: string;
  title: string;
  doc_type: string;
  confidentiality: string;
  tags: string[];
  expires_on: string | null;
  current_version_id: string | null;
  document_folders: { name: string } | null;
  members: { first_name: string; last_name: string } | null;
  document_versions: {
    id: string;
    version_no: number;
    original_name: string;
    size_bytes: number;
    checksum: string;
    scan_status: string;
    created_at: string;
  }[];
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const size = (b: number) => (b < 1024 * 1024 ? `${Math.ceil(b / 1024)} Ko` : `${(b / 1024 / 1024).toFixed(1)} Mo`);

export default async function DocumentPage({ params }: PageProps<'/app/[orgId]/documents/[docId]'>) {
  const { orgId, docId } = await params;
  if (!uuidSchema.safeParse(docId).success) notFound();
  const { supabase, org, can } = await getOrgContext(orgId);
  const { data: doc, error } = await supabase
    .from('documents')
    .select(
      'id, title, doc_type, confidentiality, tags, expires_on, current_version_id, document_folders(name), members(first_name, last_name), document_versions!document_versions_document_id_organization_id_fkey(id, version_no, original_name, size_bytes, checksum, scan_status, created_at)',
    )
    .eq('id', docId)
    .eq('organization_id', org.id)
    .maybeSingle<DocRow>();
  if (error) throw new Error('document.load_failed');
  if (!doc) notFound();

  const canReview = can('documents.write');
  const canWrite = canReview && doc.doc_type !== 'receipt';
  const [shares, roles] = canWrite
    ? await Promise.all([
        supabase
          .from('document_shares')
          .select('id, expires_at, token_hash, roles(name)')
          .eq('document_id', doc.id)
          .is('revoked_at', null)
          .order('created_at'),
        supabase
          .from('roles')
          .select('id, name')
          .or(`organization_id.is.null,organization_id.eq.${org.id}`)
          .order('name'),
      ])
    : [null, null];
  const versions = [...doc.document_versions].sort((a, b) => b.version_no - a.version_no);
  const activeShares = (shares?.data ?? []).filter((s) => !s.expires_at || s.expires_at > new Date().toISOString());
  const fields = { organizationId: org.id, documentId: doc.id };
  const download = (v: string) => `/app/${org.id}/documents/${doc.id}/download?v=${v}`;

  return (
    <div className="sc-stagger grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card className="rounded-2xl p-8">
        <Link
          href={`/app/${org.id}/documents`}
          className="inline-flex min-h-11 items-center text-app text-link hover:underline"
        >
          ← {t('document.back')}
        </Link>
        <p className="text-caption text-muted-strong">
          {t(`docType.${doc.doc_type}`)}
          {doc.document_folders && ` · ${doc.document_folders.name}`} · {t(`confidentiality.${doc.confidentiality}`)}
        </p>
        <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900">{doc.title}</h1>
        <p className="mt-2 text-app text-muted-strong">
          {doc.members && `${t('document.member')} : ${doc.members.last_name} ${doc.members.first_name} · `}
          {doc.expires_on && `${t('document.expiresOn')} : ${dmy(doc.expires_on)} · `}
          {doc.tags.map((tag) => `#${tag}`).join(' ')}
        </p>

        <h2 className="mt-8 text-h3 font-bold text-navy-900">{t('document.versions')}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {versions.map((v) => (
            <li
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
            >
              <span className="min-w-0">
                <span className="font-semibold text-navy-900">
                  {t('document.version')} {v.version_no} · {v.original_name}
                </span>
                <span className="block text-caption text-muted-strong">
                  {dmy(v.created_at)} · {size(v.size_bytes)} ·{' '}
                  <abbr title={`${t('document.checksum')} : ${v.checksum}`}>{v.checksum.slice(0, 12)}…</abbr>
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {v.scan_status === 'infected' && (
                  <span className="rounded-full bg-error-100 px-3 py-1 text-caption font-semibold text-error-strong">
                    {t('documents.infected')}
                  </span>
                )}
                {v.scan_status === 'pending' && (
                  <span className="rounded-full bg-orange-100 px-3 py-1 text-caption font-semibold text-orange-strong">
                    {t('documents.pending')}
                  </span>
                )}
                {(v.scan_status === 'clean' || (v.scan_status === 'pending' && canReview)) && (
                  <a
                    href={download(v.id)}
                    className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 font-semibold text-navy-900"
                  >
                    {v.scan_status === 'pending' ? t('document.check') : t('document.download')}
                  </a>
                )}
                {v.scan_status === 'pending' && canReview && (
                  <>
                    <ActionForm
                      action={reviewVersionAction}
                      fields={{ ...fields, versionId: v.id, decision: 'approve' }}
                      label={t('document.approve')}
                      variant="dark"
                    />
                    <ActionForm
                      action={reviewVersionAction}
                      fields={{ ...fields, versionId: v.id, decision: 'block' }}
                      label={t('document.block')}
                    />
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>

        {canWrite && (
          <div className="mt-8">
            <h2 className="mb-3 text-h3 font-bold text-navy-900">{t('document.newVersion')}</h2>
            <SimpleForm
              action={addVersionAction}
              fields={fields}
              submit={t('document.newVersion')}
              variant="dark"
              className="grid gap-4"
            >
              <FileField id="v-file" />
            </SimpleForm>
          </div>
        )}
      </Card>

      {canWrite && (
        <div className="flex flex-col gap-6">
          <Card className="rounded-2xl">
            <h2 className="mb-4 text-h3 font-bold text-navy-900">{t('share.title')}</h2>
            {activeShares.length === 0 ? (
              <p className="mb-4 text-app text-muted-strong">{t('share.none')}</p>
            ) : (
              <ul className="mb-4 flex flex-col gap-2">
                {activeShares.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-app"
                  >
                    <span>
                      {s.token_hash ? t('share.link') : (s.roles as unknown as { name: string } | null)?.name}
                      {s.expires_at && (
                        <span className="block text-caption text-muted-strong">
                          {t('share.expires')} {dmy(s.expires_at)}
                        </span>
                      )}
                    </span>
                    <ActionForm
                      action={revokeShareAction}
                      fields={{ organizationId: org.id, shareId: s.id }}
                      label={t('share.revoke')}
                    />
                  </li>
                ))}
              </ul>
            )}
            <SimpleForm
              action={shareWithRoleAction}
              fields={fields}
              submit={t('share.roleAdd')}
              variant="ghost"
              className="mb-6 grid gap-3"
            >
              <SelectField id="s-role" name="roleId" label={t('share.role')}>
                {(roles?.data ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </SelectField>
            </SimpleForm>
            <h3 className="mb-2 font-semibold text-navy-900">{t('share.link')}</h3>
            <ShareLinkForm organizationId={org.id} documentId={doc.id} />
          </Card>
          <Card className="rounded-2xl">
            <ActionForm action={deleteDocumentAction} fields={fields} label={t('document.delete')}>
              <label className="flex min-h-11 items-center gap-3 text-app">
                <input type="checkbox" name="confirm" className="size-5 accent-navy-900" />
                {t('document.deleteConfirm')}
              </label>
            </ActionForm>
          </Card>
        </div>
      )}
    </div>
  );
}
