'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { memberSchema, uuidSchema, validateImportTable, type ImportIssue, type MessageKey } from '@sc/shared';
import { isRateLimited } from '@/lib/auth/rate-limit';
import { dbErrorKey, field, toFieldErrors, type FormState } from '@/lib/forms';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readTable } from './file';

async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');
  return { supabase, userId };
}

function memberErrorKey(error: { code?: string; message?: string }, scope: string): MessageKey {
  if (error.code === '23505') return 'member.duplicate';
  if (error.code === '23514' && error.message?.includes('guardian')) return 'member.guardianRequired';
  return dbErrorKey(error, scope);
}

/** Form fields → member payload (guardian block is optional; required by the database for minors). */
function readMemberForm(form: FormData) {
  const guardianName = field(form, 'guardianName');
  return memberSchema.safeParse({
    first_name: field(form, 'firstName'),
    last_name: field(form, 'lastName'),
    gender: field(form, 'gender'),
    birth_date: field(form, 'birthDate'),
    phone: field(form, 'phone').replace(/[\s.()-]/g, ''),
    email: field(form, 'email'),
    address: field(form, 'address'),
    member_type: field(form, 'memberType') || undefined,
    status: field(form, 'status') || undefined,
    joined_on: field(form, 'joinedOn'),
    guardians: guardianName
      ? [
          {
            full_name: guardianName,
            relationship: field(form, 'guardianRelationship'),
            phone: field(form, 'guardianPhone').replace(/[\s.()-]/g, ''),
            email: field(form, 'guardianEmail'),
            consent: form.get('guardianConsent') === 'on',
          },
        ]
      : [],
  });
}

/** Form field names differ from payload keys: map zod paths back to the inputs. */
const FIELD_NAMES: Record<string, string> = {
  first_name: 'firstName',
  last_name: 'lastName',
  birth_date: 'birthDate',
  member_type: 'memberType',
  joined_on: 'joinedOn',
  guardians: 'guardianName',
};

function memberFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  return toFieldErrors(
    issues.map((i) => {
      const [head, , sub] = i.path.map(String);
      const key =
        head === 'guardians' && sub
          ? `guardian${sub === 'full_name' ? 'Name' : sub[0]!.toUpperCase() + sub.slice(1)}`
          : (FIELD_NAMES[head!] ?? head!);
      return { path: [key], message: i.message };
    }),
  );
}

export async function createMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  if (!uuidSchema.safeParse(orgId).success) return { error: 'error.generic' };
  const parsed = readMemberForm(form);
  if (!parsed.success) return { fieldErrors: memberFieldErrors(parsed.error.issues) };
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`member-create:${userId}`, 120)) return { error: 'error.rateLimited' };

  const { data: memberId, error } = await supabase.rpc('create_member', {
    p_organization_id: orgId,
    p_member: parsed.data,
  });
  if (error || typeof memberId !== 'string') return { error: memberErrorKey(error ?? {}, 'create_member') };
  revalidatePath(`/app/${orgId}/members`);
  redirect(`/app/${orgId}/members/${memberId}?created=1`);
}

/** Identity fields only; guardians are managed by the database rules (a minor always keeps one). */
export async function updateMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  const memberId = field(form, 'memberId');
  if (!uuidSchema.safeParse(orgId).success || !uuidSchema.safeParse(memberId).success)
    return { error: 'error.generic' };
  const parsed = readMemberForm(form);
  if (!parsed.success) return { fieldErrors: memberFieldErrors(parsed.error.issues) };
  const { supabase } = await requireUser();
  const m = parsed.data;

  const { data, error } = await supabase
    .from('members')
    .update({
      first_name: m.first_name,
      last_name: m.last_name,
      gender: m.gender ?? null,
      birth_date: m.birth_date ?? null,
      phone: m.phone ?? null,
      email: m.email?.toLowerCase() ?? null,
      address: m.address ?? null,
      member_type: m.member_type,
      status: m.status,
      ...(m.joined_on ? { joined_on: m.joined_on } : {}),
    })
    .eq('id', memberId)
    .eq('organization_id', orgId)
    .select('id');
  if (error) return { error: memberErrorKey(error, 'update_member') };
  // RLS silently filters rows the user cannot write.
  if (!data?.length) return { error: 'error.forbidden' };
  revalidatePath(`/app/${orgId}/members`);
  return { success: 'member.saved' };
}

export async function deleteMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = field(form, 'organizationId');
  const memberId = field(form, 'memberId');
  if (!uuidSchema.safeParse(orgId).success || !uuidSchema.safeParse(memberId).success)
    return { error: 'error.generic' };
  if (form.get('confirm') !== 'on') return { error: 'member.deleteConfirm' };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from('members')
    .delete()
    .eq('id', memberId)
    .eq('organization_id', orgId)
    .select('id');
  if (error) return { error: dbErrorKey(error, 'delete_member') };
  if (!data?.length) return { error: 'error.forbidden' };
  revalidatePath(`/app/${orgId}/members`);
  redirect(`/app/${orgId}/members`);
}

export interface ImportState {
  error?: MessageKey;
  step?: 'checked' | 'done';
  total?: number;
  valid?: number;
  inserted?: number;
  issues?: ImportIssue[];
}

const DB_ISSUE: Record<string, MessageKey> = {
  duplicate: 'member.duplicate',
  guardian_required: 'member.guardianRequired',
  invalid: 'import.invalidValue',
};

/**
 * M03-05, two passes on the same file: "check" validates and previews, "import" inserts the valid rows.
 * The file is re-read and re-validated on the server each time; nothing is stored between steps.
 */
export async function importMembersAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const orgId = field(form, 'organizationId');
  const file = form.get('file');
  if (!uuidSchema.safeParse(orgId).success) return { error: 'error.generic' };
  if (!(file instanceof File)) return { error: 'import.badFile' };
  const { supabase, userId } = await requireUser();
  if (await isRateLimited(`member-import:${userId}`, 30)) return { error: 'error.rateLimited' };

  const read = await readTable(file);
  if ('error' in read) return { error: read.error };
  const { rows, issues, total } = validateImportTable(read.table);

  if (field(form, 'intent') !== 'import') {
    return { step: 'checked', total, valid: rows.length, issues };
  }
  if (!rows.length) return { step: 'checked', total, valid: 0, issues, error: 'import.nothing' };

  const { data, error } = await supabase.rpc('import_members', {
    p_organization_id: orgId,
    p_file_name: file.name.slice(0, 200),
    p_rows: rows.map((r) => ({ line: r.line, ...r.member })),
  });
  if (error || !data) return { error: dbErrorKey(error ?? {}, 'import_members') };
  const result = data as { inserted: number; errors: ImportIssue[] };
  const dbIssues = result.errors.map((e) => ({ ...e, code: DB_ISSUE[e.code] ?? 'import.invalidValue' }));
  revalidatePath(`/app/${orgId}/members`);
  return {
    step: 'done',
    total,
    valid: rows.length,
    inserted: result.inserted,
    issues: [...issues, ...dbIssues].sort((a, b) => a.row - b.row),
  };
}
