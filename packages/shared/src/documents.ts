import { z } from 'zod';

export const DOC_TYPES = [
  'statutes',
  'minutes',
  'financial',
  'license',
  'insurance',
  'certificate',
  'id_document',
  'other',
] as const;
export const CONFIDENTIALITY = ['members', 'staff', 'restricted'] as const;
export const FOLDER_CATEGORIES = ['statutes', 'minutes', 'finance', 'licenses', 'insurance', 'other'] as const;
/** Days before expiry when managers are alerted (M07-07), mirrored in the database. */
export const EXPIRY_ALERT_DAYS = 30;
export const SHARE_MAX_DAYS = 30;

const optUuid = z.union([z.literal('').transform(() => undefined), z.uuid()]).optional();

/** "tag1, tag2" → ['tag1', 'tag2'] (trimmed, lower-case, unique, at most 10). */
export const tagsSchema = z
  .string()
  .max(300, 'field.tooLong')
  .transform((v) => [
    ...new Set(
      v
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ])
  .pipe(z.array(z.string().max(30, 'document.tagTooLong')).max(10, 'document.tooManyTags'));

export const documentSchema = z.object({
  title: z.string().trim().min(2, 'document.titleRequired').max(150, 'field.tooLong'),
  folder_id: optUuid,
  member_id: optUuid,
  doc_type: z.enum(DOC_TYPES).default('other'),
  confidentiality: z.enum(CONFIDENTIALITY).default('staff'),
  tags: tagsSchema.default([]),
  expires_on: z
    .union([z.literal('').transform(() => undefined), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid')])
    .optional(),
});

export const folderSchema = z.object({
  name: z.string().trim().min(2, 'folder.nameRequired').max(80, 'field.tooLong'),
  category: z.enum(FOLDER_CATEGORIES).default('other'),
});

export const shareLinkSchema = z.object({
  days: z.coerce.number().int().min(1, 'share.daysInvalid').max(SHARE_MAX_DAYS, 'share.daysInvalid'),
});
