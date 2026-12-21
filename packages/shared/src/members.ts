import { z } from 'zod';
import { emailSchema } from './auth.js';

export const MEMBER_TYPES = ['player', 'coach', 'official', 'volunteer', 'supporter'] as const;
export const MEMBER_STATUSES = ['active', 'suspended', 'former', 'pending'] as const;
export const GENDERS = ['female', 'male', 'other'] as const;
export type MemberType = (typeof MEMBER_TYPES)[number];
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

/** Import limits (M03-05): bounded work per request on low-end servers and slow links. */
export const IMPORT_MAX_ROWS = 2000;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

const empty = z.literal('').transform(() => undefined);
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'field.tooLong')
    .transform((v) => v || undefined)
    .optional();
const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9][0-9]{6,14}$/, 'phone.invalid');
const pastDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date.invalid')
  .refine(isRealDate, 'date.invalid')
  .refine((v) => v <= new Date().toISOString().slice(0, 10), 'date.future');

export const guardianSchema = z.object({
  full_name: z.string().trim().min(2, 'member.guardianNameRequired').max(200, 'field.tooLong'),
  relationship: z.string().trim().min(2, 'member.relationshipRequired').max(50, 'field.tooLong'),
  phone,
  email: z.union([empty, emailSchema]).optional(),
  // A guardian is only recorded once their written consent is collected (M03-04).
  consent: z.literal(true, { message: 'member.consentRequired' }),
});

export const memberSchema = z.object({
  first_name: z.string().trim().min(1, 'member.firstNameRequired').max(100, 'field.tooLong'),
  last_name: z.string().trim().min(1, 'member.lastNameRequired').max(100, 'field.tooLong'),
  gender: z.union([empty, z.enum(GENDERS)]).optional(),
  birth_date: z.union([empty, pastDate]).optional(),
  phone: z.union([empty, phone]).optional(),
  email: z.union([empty, emailSchema]).optional(),
  address: optText(300),
  member_type: z.enum(MEMBER_TYPES).default('player'),
  status: z.enum(MEMBER_STATUSES).default('active'),
  joined_on: z.union([empty, pastDate]).optional(),
  guardians: z.array(guardianSchema).max(3).default([]),
});
export type MemberInput = z.infer<typeof memberSchema>;

function isRealDate(iso: string): boolean {
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso);
}

// ---------------------------------------------------------------------------
// Fichier d'import : en-têtes reconnus (français ou anglais, accents et casse ignorés)
// ---------------------------------------------------------------------------
type Column =
  | 'last_name'
  | 'first_name'
  | 'gender'
  | 'birth_date'
  | 'phone'
  | 'email'
  | 'address'
  | 'member_type'
  | 'joined_on'
  | 'guardian_name'
  | 'guardian_relationship'
  | 'guardian_phone'
  | 'guardian_email';

/** Header of the downloadable template, in column order. */
export const IMPORT_TEMPLATE_HEADERS = [
  'Nom',
  'Prénom',
  'Sexe',
  'Date de naissance',
  'Téléphone',
  'E-mail',
  'Adresse',
  'Type',
  "Date d'adhésion",
  'Tuteur nom',
  'Tuteur lien',
  'Tuteur téléphone',
  'Tuteur e-mail',
] as const;

const HEADER_ALIASES: Record<string, Column> = {
  nom: 'last_name',
  'last name': 'last_name',
  prenom: 'first_name',
  'first name': 'first_name',
  sexe: 'gender',
  genre: 'gender',
  gender: 'gender',
  'date de naissance': 'birth_date',
  'birth date': 'birth_date',
  telephone: 'phone',
  phone: 'phone',
  email: 'email',
  'e-mail': 'email',
  adresse: 'address',
  address: 'address',
  type: 'member_type',
  "date d'adhesion": 'joined_on',
  'joined on': 'joined_on',
  'tuteur nom': 'guardian_name',
  'tuteur lien': 'guardian_relationship',
  'tuteur telephone': 'guardian_phone',
  'tuteur e-mail': 'guardian_email',
  'tuteur email': 'guardian_email',
};

const VALUE_ALIASES: Partial<Record<Column, Record<string, string>>> = {
  gender: {
    f: 'female',
    femme: 'female',
    female: 'female',
    m: 'male',
    h: 'male',
    homme: 'male',
    male: 'male',
    autre: 'other',
    other: 'other',
  },
  member_type: {
    joueur: 'player',
    joueuse: 'player',
    athlete: 'player',
    player: 'player',
    entraineur: 'coach',
    entraineuse: 'coach',
    coach: 'coach',
    dirigeant: 'official',
    dirigeante: 'official',
    official: 'official',
    benevole: 'volunteer',
    volunteer: 'volunteer',
    supporter: 'supporter',
    supportrice: 'supporter',
  },
};

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .trim()
    .toLowerCase();

export type Cell = string | number | boolean | Date | null | undefined;

/** Cell → trimmed text. Excel dates arrive as Date objects, kept as ISO dates. */
function cellText(cell: Cell): string {
  if (cell == null) return '';
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? '' : cell.toISOString().slice(0, 10);
  return String(cell).trim();
}

/** "JJ/MM/AAAA", "JJ-MM-AAAA", "AAAA-MM-JJ" → "AAAA-MM-JJ"; anything else is returned as is (then rejected). */
export function normalizeDate(v: string): string {
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (dmy) return `${dmy[3]}-${dmy[2]!.padStart(2, '0')}-${dmy[1]!.padStart(2, '0')}`;
  return v;
}

/** Strips spaces, dots and dashes; "00" becomes "+". No country is assumed (exportable). */
export function normalizePhone(v: string): string {
  const s = v.replace(/[\s.()-]/g, '');
  return s.startsWith('00') ? `+${s.slice(2)}` : s;
}

export interface ImportRow {
  line: number;
  member: MemberInput;
}
export interface ImportIssue {
  row: number;
  field: string | null;
  code: string;
}

/**
 * Validates a parsed sheet (first row = headers). Line numbers match the file (header = line 1).
 * Also flags duplicates inside the file; duplicates with existing members are caught by the database.
 */
export function validateImportTable(table: Cell[][]): { rows: ImportRow[]; issues: ImportIssue[]; total: number } {
  const [header = [], ...body] = table;
  const columns = header.map((h) => HEADER_ALIASES[fold(cellText(h))]);
  if (!columns.includes('last_name') || !columns.includes('first_name')) {
    return { rows: [], issues: [{ row: 1, field: null, code: 'import.missingColumns' }], total: 0 };
  }

  const rows: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  const seen = new Map<string, number>();
  let total = 0;

  body.forEach((cells, i) => {
    const line = i + 2;
    const raw: Partial<Record<Column, string>> = {};
    columns.forEach((col, c) => {
      if (!col) return;
      const text = cellText(cells[c]);
      raw[col] = VALUE_ALIASES[col]?.[fold(text)] ?? text;
    });
    if (Object.values(raw).every((v) => !v)) return; // blank line
    total += 1;

    const date = (v?: string) => normalizeDate(v ?? '');
    const guardianGiven = raw.guardian_name || raw.guardian_phone;
    const parsed = memberSchema.safeParse({
      first_name: raw.first_name ?? '',
      last_name: raw.last_name ?? '',
      gender: raw.gender ?? '',
      birth_date: date(raw.birth_date),
      phone: normalizePhone(raw.phone ?? ''),
      email: raw.email ?? '',
      address: raw.address ?? '',
      member_type: raw.member_type || undefined,
      joined_on: date(raw.joined_on),
      guardians: guardianGiven
        ? [
            {
              full_name: raw.guardian_name ?? '',
              relationship: raw.guardian_relationship ?? '',
              phone: normalizePhone(raw.guardian_phone ?? ''),
              email: raw.guardian_email ?? '',
              // The person importing certifies the parental consent was collected on paper.
              consent: true,
            },
          ]
        : [],
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      const path = issue.path.map(String);
      // Zod's built-in email message is not a translation key.
      const code = path.at(-1) === 'email' ? 'email.invalid' : issue.message;
      issues.push({ row: line, field: path[0] === 'guardians' ? 'guardian' : (path[0] ?? null), code });
      return;
    }

    const m = parsed.data;
    const keys = [
      m.email && `e:${m.email.toLowerCase()}`,
      m.birth_date && `i:${fold(m.first_name)}|${fold(m.last_name)}|${m.birth_date}`,
    ].filter((k): k is string => Boolean(k));
    const dup = keys.find((k) => seen.has(k));
    if (dup) {
      issues.push({ row: line, field: dup.startsWith('e:') ? 'email' : 'identity', code: 'import.duplicateInFile' });
      return;
    }
    keys.forEach((k) => seen.set(k, line));
    rows.push({ line, member: m });
  });

  return { rows, issues, total };
}

// ---------------------------------------------------------------------------
// CSV (RFC 4180) : séparateur « ; » (Excel en français) ou « , », détecté sur l'en-tête.
// ---------------------------------------------------------------------------
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

/** CSV export: always quoted, « ; » separator and BOM so Excel opens accents correctly. Neutralises formulas. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    let s = v == null ? '' : String(v);
    // CSV injection: neutralise formulas, but keep international phone numbers (+241…) intact.
    if (/^[=@\t\r]/.test(s) || /^[+-](?![0-9]+$)/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return `\uFEFF${rows.map((r) => r.map(esc).join(';')).join('\r\n')}\r\n`;
}
