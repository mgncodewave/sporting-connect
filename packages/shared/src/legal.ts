import { z } from 'zod';

export const LEGAL_CATEGORIES = [
  'creation',
  'statutes',
  'assemblies',
  'tax',
  'insurance',
  'contracts',
  'data_protection',
  'other',
] as const;
export type LegalCategory = (typeof LEGAL_CATEGORIES)[number];
export const LEGAL_PRIORITIES = ['low', 'normal', 'high'] as const;

export const legalRequestSchema = z.object({
  subject: z.string().trim().min(3, 'legal.subjectRequired').max(150, 'field.tooLong'),
  description: z.string().trim().min(10, 'legal.descriptionRequired').max(4000, 'field.tooLong'),
  priority: z.enum(LEGAL_PRIORITIES),
});

export const legalMessageSchema = z.object({
  body: z.string().trim().min(1, 'message.required').max(4000, 'field.tooLong'),
});

export const complianceDueSchema = z.object({
  due_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid'),
});

export interface TemplateVariable {
  key: string;
  label: string;
}

/** Keeps only well-formed variable descriptors from the template's JSON. */
export function templateVariables(raw: unknown): TemplateVariable[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (v): v is TemplateVariable =>
      typeof v?.key === 'string' && /^[a-z][a-z0-9_]{0,40}$/.test(v.key) && typeof v?.label === 'string',
  );
}

/** Replaces {{key}} with the value typed; an empty value keeps a visible blank to fill by hand. */
export function fillTemplate(body: string, values: Record<string, string>): string {
  return body.replace(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g, (_, key: string) => values[key]?.trim() || '________');
}
