import { describe, expect, it } from 'vitest';
import { detectMime, sha256, stripImageMetadata } from './file';

const b = (...parts: (number[] | string)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
const has = (bytes: Uint8Array, s: string) => Buffer.from(bytes).includes(s, 0, 'latin1');

describe('detectMime', () => {
  it('trusts the content, not the extension', () => {
    expect(detectMime(b('%PDF-1.7'), 'statuts.pdf')).toBe('application/pdf');
    expect(detectMime(b('%PDF-1.7'), 'photo.jpg')).toBe('application/pdf');
    expect(detectMime(b('<script>'), 'evil.pdf')).toBeNull();
    expect(detectMime(b('MZ\x90\x00'), 'setup.docx')).toBeNull();
  });
  it('accepts office files only when container and extension agree', () => {
    const docx = b([0x50, 0x4b, 0x03, 0x04], '....[Content_Types].xml....word/document.xml');
    expect(detectMime(docx, 'pv.docx')).toContain('wordprocessingml');
    expect(detectMime(docx, 'pv.xlsx')).toBeNull();
    expect(detectMime(b([0x50, 0x4b, 0x03, 0x04], 'payload.js'), 'a.docx')).toBeNull();
  });
  it('accepts UTF-8 CSV, refuses binary disguised as CSV', () => {
    expect(detectMime(new Uint8Array(Buffer.from('Nom;Prénom\n', 'utf8')), 'liste.csv')).toBe('text/csv');
    expect(detectMime(b([0x00, 0x01, 0xff]), 'liste.csv')).toBeNull();
  });
});

describe('stripImageMetadata', () => {
  it('removes JPEG EXIF (GPS) and keeps the image data', () => {
    const exif = 'Exif\x00\x00GPS-LATITUDE';
    const jpg = b(
      [0xff, 0xd8, 0xff, 0xe1, 0x00, exif.length + 2],
      exif,
      [0xff, 0xdb, 0x00, 0x04, 0x01, 0x02],
      [0xff, 0xda],
      'IMAGEDATA',
      [0xff, 0xd9],
    );
    const out = stripImageMetadata(jpg, 'image/jpeg');
    expect(has(out, 'GPS')).toBe(false);
    expect(has(out, 'IMAGEDATA')).toBe(true);
    expect(Array.from(out.subarray(0, 4))).toEqual([0xff, 0xd8, 0xff, 0xdb]);
  });
  it('removes PNG text and eXIf chunks', () => {
    const chunk = (type: string, data: string) => b([0, 0, 0, data.length], type, data, [0, 0, 0, 0]);
    const png = Buffer.concat([
      b([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', 'HEADER'),
      chunk('tEXt', 'Author\x00Someone'),
      chunk('eXIf', 'GPS'),
      chunk('IEND', ''),
    ]);
    const out = stripImageMetadata(png, 'image/png');
    expect(has(out, 'Someone') || has(out, 'GPS')).toBe(false);
    expect(has(out, 'IHDR') && has(out, 'IEND')).toBe(true);
  });
});

it('fingerprints content with SHA-256', () => {
  expect(sha256(b('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
