import { describe, expect, it } from 'vitest';
import { normalizeDate, normalizePhone, parseCsv, toCsv, validateImportTable } from './members.js';

const HEAD = [
  'Nom',
  'Prénom',
  'Date de naissance',
  'Téléphone',
  'E-mail',
  'Type',
  'Tuteur nom',
  'Tuteur lien',
  'Tuteur téléphone',
];

describe('parseCsv', () => {
  it('detects « ; », handles quotes, BOM and CRLF', () => {
    expect(parseCsv('\uFEFFNom;Prénom\r\n"Ndong; fils";"Awa ""A"""\r\n')).toEqual([
      ['Nom', 'Prénom'],
      ['Ndong; fils', 'Awa "A"'],
    ]);
  });
  it('falls back to « , »', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('normalizers', () => {
  it('reads French dates and keeps ISO', () => {
    expect(normalizeDate('3/4/2001')).toBe('2001-04-03');
    expect(normalizeDate('2001-04-03')).toBe('2001-04-03');
  });
  it('cleans phone numbers without assuming a country', () => {
    expect(normalizePhone('00241 06 00-00.01')).toBe('+24106000001');
    expect(normalizePhone('06 00 00 01')).toBe('06000001');
  });
});

describe('validateImportTable', () => {
  it('maps headers, validates rows and reports file line numbers', () => {
    const r = validateImportTable([
      HEAD,
      ['Ndong', 'Awa', '12/04/1990', '+241 06 00 00 01', 'awa@test.local', 'Joueuse', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['Mba', '', '', '', '', '', '', '', ''],
      ['Obiang', 'Zoé', '31/02/2000', '', '', '', '', '', ''],
      ['Nze', 'Léo', new Date('2016-05-01'), '', '', 'Entraîneur', 'Awa Ndong', 'mère', '+24106000001'],
      ['Ndong', 'Awa bis', '', '', 'AWA@test.local', '', '', '', ''],
      ['Ella', 'Paul', '', '0600', '', '', '', '', ''],
      ['Ella', 'Mail', '', '', 'pas-un-email', '', '', '', ''],
    ]);
    expect(r.total).toBe(7);
    expect(r.rows.map((x) => x.line)).toEqual([2, 6]);
    expect(r.rows[0]!.member).toMatchObject({ phone: '+24106000001', birth_date: '1990-04-12', member_type: 'player' });
    expect(r.rows[1]!.member.guardians).toHaveLength(1);
    expect(r.issues).toEqual([
      { row: 4, field: 'first_name', code: 'member.firstNameRequired' },
      { row: 5, field: 'birth_date', code: 'date.invalid' },
      { row: 7, field: 'email', code: 'import.duplicateInFile' },
      { row: 8, field: 'phone', code: 'phone.invalid' },
      { row: 9, field: 'email', code: 'email.invalid' },
    ]);
  });
  it('rejects a file without name columns', () => {
    expect(validateImportTable([['Foo']]).issues[0]!.code).toBe('import.missingColumns');
  });
});

describe('toCsv', () => {
  it('quotes, adds a BOM and neutralises formulas but keeps phone numbers', () => {
    expect(toCsv([['=1+1', '+24106000001', 'a"b']])).toBe('\uFEFF"\'=1+1";"+24106000001";"a""b"\r\n');
  });
});
