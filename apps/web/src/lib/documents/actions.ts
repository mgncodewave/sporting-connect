'use server';

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { documentSchema, folderSchema, shareLinkSchema, uuidSchema, type MessageKey } from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DOCUMENT_MAX_BYTES, detectMime, extensionOf, sha256, stripImageMetadata } from './file';

async function context(form: FormData) {
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(orgId).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId, orgId };
}
type Ctx = NonNullable<Awaited<ReturnType<typeof context>>>;

/** Checks the uploaded file by content, removes image metadata, fingerprints it. */
async function readUpload(
  form: FormData,
): Promise<{ bytes: Uint8Array; mime: string; name: string } | { key: MessageKey }> {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { key: 'document.fileRequired' };
  if (file.size > DOCUMENT_MAX_BYTES) return { key: 'document.fileTooLarge' };
  const raw = new Uint8Array(await file.arrayBuffer());
  const mime = detectMime(raw, file.name);
  if (!mime) return { key: 'document.fileType' };
  const name = file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(-200) || 'document';
  return { bytes: stripImageMetadata(raw, mime), mime, name };
}

/** Stores a version: random object name under <org>/<document>/, then the version row (RLS checks both). */
async function storeVersion(c: Ctx, documentId: string, up: { bytes: Uint8Array; mime: string; name: string }) {
  const path = `${c.orgId}/${documentId}/${randomUUID()}.${extensionOf(up.mime)}`;
  const { error: upErr } = await c.supabase.storage
    .from('documents')
    .upload(path, up.bytes, { contentType: up.mime, upsert: false });
  if (upErr) {
    console.error(`[storage] upload failed: ${upErr.name}`);
    return 'error.forbidden' as const;
  }
  const { error } = await c.supabase.from('document_versions').insert({
    organization_id: c.orgId,
    document_id: documentId,
    storage_path: path,
    original_name: up.name,
    mime_type: up.mime,
    size_bytes: up.bytes.length,
    checksum: sha256(up.bytes),
    created_by: c.userId,
  });
  if (error) {
    await c.supabase.storage.from('documents').remove([path]);
    return dbErrorKey(error, 'insert_version');
  }
  return null;
}

/** M07-01 / M07-03 */
export async function uploadDocumentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = documentSchema.safeParse({
    title: field(form, 'title'),
    folder_id: field(form, 'folderId'),
    member_id: field(form, 'memberId'),
    doc_type: field(form, 'docType') || undefined,
    confidentiality: field(form, 'confidentiality') || undefined,
    tags: field(form, 'tags'),
    expires_on: field(form, 'expiresOn'),
  });
  if (!parsed.success) {
    return {
      fieldErrors: toFieldErrors(
        parsed.error.issues.map((i) => ({
          ...i,
          path: [{ expires_on: 'expiresOn', doc_type: 'docType' }[String(i.path[0])] ?? i.path[0]!],
        })),
      ),
    };
  }
  if (await isRateLimited(`doc-upload:${c.userId}`, 30)) return { error: 'error.rateLimited' };
  const up = await readUpload(form);
  if ('key' in up) return { fieldErrors: { file: up.key } };

  const { data: doc, error } = await c.supabase
    .from('documents')
    .insert({ organization_id: c.orgId, uploaded_by: c.userId, ...parsed.data })
    .select('id')
    .single();
  if (error) return { error: dbErrorKey(error, 'insert_document') };
  const failed = await storeVersion(c, doc.id, up);
  if (failed) {
    await c.supabase.from('documents').delete().eq('id', doc.id);
    return { error: failed };
  }
  revalidatePath(`/app/${c.orgId}/documents`);
  return { success: 'documents.uploaded' };
}

/** M07-04 */
export async function addVersionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const documentId = field(form, 'documentId');
  if (!c || !uuidSchema.safeParse(documentId).success) return { error: 'error.forbidden' };
  if (await isRateLimited(`doc-upload:${c.userId}`, 30)) return { error: 'error.rateLimited' };
  const up = await readUpload(form);
  if ('key' in up) return { fieldErrors: { file: up.key } };
  const failed = await storeVersion(c, documentId, up);
  if (failed) return { error: failed };
  revalidatePath(`/app/${c.orgId}/documents/${documentId}`);
  return { success: 'document.versionAdded' };
}

export async function deleteDocumentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const documentId = field(form, 'documentId');
  if (!c || !uuidSchema.safeParse(documentId).success) return { error: 'error.forbidden' };
  if (form.get('confirm') !== 'on') return { error: 'member.deleteConfirm' };
  const { data: versions } = await c.supabase
    .from('document_versions')
    .select('storage_path')
    .eq('document_id', documentId);
  // Files first (their read access depends on the version rows), then the rows.
  if (versions?.length) {
    const { error: rmErr } = await c.supabase.storage.from('documents').remove(versions.map((v) => v.storage_path));
    if (rmErr) return { error: 'error.forbidden' };
  }
  const { data, error } = await c.supabase.from('documents').delete().eq('id', documentId).select('id');
  if (error) return { error: dbErrorKey(error, 'delete_document') };
  if (!data.length) return { error: 'error.forbidden' };
  redirect(`/app/${c.orgId}/documents`);
}

/** M07-02 */
export async function createFolderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const parsed = folderSchema.safeParse({ name: field(form, 'name'), category: field(form, 'category') || undefined });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  const { error } = await c.supabase.from('document_folders').insert({ organization_id: c.orgId, ...parsed.data });
  if (error) return { error: error.code === '23505' ? 'folder.duplicate' : dbErrorKey(error, 'create_folder') };
  revalidatePath(`/app/${c.orgId}/documents`);
  return { success: 'folder.created' };
}

/** M07-05: internal sharing with a role. */
export async function shareWithRoleAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const documentId = field(form, 'documentId');
  const roleId = field(form, 'roleId');
  if (!c || !uuidSchema.safeParse(documentId).success || !uuidSchema.safeParse(roleId).success) {
    return { error: 'error.forbidden' };
  }
  const { error } = await c.supabase
    .from('document_shares')
    .insert({ organization_id: c.orgId, document_id: documentId, role_id: roleId, created_by: c.userId });
  if (error && error.code !== '23505') return { error: dbErrorKey(error, 'share_role') };
  revalidatePath(`/app/${c.orgId}/documents/${documentId}`);
  return { success: 'share.roleDone' };
}

/** M07-05: temporary link. Only the SHA-256 of the token is stored; the link is shown once. */
export async function createShareLinkAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const documentId = field(form, 'documentId');
  if (!c || !uuidSchema.safeParse(documentId).success) return { error: 'error.forbidden' };
  const parsed = shareLinkSchema.safeParse({ days: field(form, 'days') });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error.issues) };
  if (await isRateLimited(`share:${c.userId}`, 20)) return { error: 'error.rateLimited' };
  const token = randomBytes(32).toString('hex');
  const { error } = await c.supabase.from('document_shares').insert({
    organization_id: c.orgId,
    document_id: documentId,
    token_hash: createHash('sha256').update(token).digest('hex'),
    expires_at: new Date(Date.now() + parsed.data.days * 86_400_000).toISOString(),
    created_by: c.userId,
  });
  if (error) return { error: dbErrorKey(error, 'share_link') };
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
  revalidatePath(`/app/${c.orgId}/documents/${documentId}`);
  return { success: 'share.created', shareLink: `${origin}/share/${token}` };
}

export async function revokeShareAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const shareId = field(form, 'shareId');
  if (!c || !uuidSchema.safeParse(shareId).success) return { error: 'error.forbidden' };
  const { data, error } = await c.supabase
    .from('document_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', shareId)
    .is('revoked_at', null)
    .select('document_id');
  if (error) return { error: dbErrorKey(error, 'revoke_share') };
  if (!data.length) return { error: 'error.forbidden' };
  revalidatePath(`/app/${c.orgId}/documents/${data[0]!.document_id}`);
  return { success: 'share.revoked' };
}

/** M10-01 */
export async function markNotificationsReadAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  if (!c) return { error: 'error.forbidden' };
  const { error } = await c.supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', c.userId)
    .is('read_at', null);
  if (error) return { error: dbErrorKey(error, 'mark_read') };
  revalidatePath(`/app/${c.orgId}`, 'layout');
  return {};
}

/** Fiche sécurité §9: a manager approves (or blocks) a version; until then it stays blocked. */
export async function reviewVersionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const c = await context(form);
  const versionId = field(form, 'versionId');
  const documentId = field(form, 'documentId');
  const decision = field(form, 'decision');
  if (!c || !uuidSchema.safeParse(versionId).success || !uuidSchema.safeParse(documentId).success) {
    return { error: 'error.forbidden' };
  }
  if (decision !== 'approve' && decision !== 'block') return { error: 'error.forbidden' };
  const { error } = await c.supabase.rpc('review_document_version', {
    p_version_id: versionId,
    p_clean: decision === 'approve',
  });
  if (error)
    return { error: error.code === '23514' ? 'document.alreadyReviewed' : dbErrorKey(error, 'review_version') };
  revalidatePath(`/app/${c.orgId}/documents/${documentId}`);
  return { success: decision === 'approve' ? 'document.approved' : 'document.blocked' };
}
