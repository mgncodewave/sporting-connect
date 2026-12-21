import { describe, expect, it } from 'vitest';
import { documentSchema, shareLinkSchema, tagsSchema } from './documents.js';

describe('documents', () => {
  it('normalizes tags', () => {
    expect(tagsSchema.parse(' Assurance, assurance ,2026,, ')).toEqual(['assurance', '2026']);
    expect(tagsSchema.safeParse(Array.from({ length: 11 }, (_, i) => `t${i}`).join(',')).success).toBe(false);
  });
  it('defaults confidentiality to staff and refuses receipts from the form', () => {
    expect(documentSchema.parse({ title: 'Statuts', tags: '' }).confidentiality).toBe('staff');
    expect(documentSchema.safeParse({ title: 'R', doc_type: 'receipt', tags: '' }).success).toBe(false);
  });
  it('caps share links at 30 days', () => {
    expect(shareLinkSchema.safeParse({ days: '31' }).success).toBe(false);
    expect(shareLinkSchema.parse({ days: '7' }).days).toBe(7);
  });
});
