/**
 * Upload checks (fiche sécurité §9): type decided by content (magic bytes), image metadata removed,
 * SHA-256 fingerprint. Pure functions, no dependency.
 */
import { createHash } from 'node:crypto';

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

const MIME = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  csv: 'text/csv',
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const contains = (b: Uint8Array, s: string) =>
  Buffer.from(b.buffer, b.byteOffset, b.byteLength).includes(s, 0, 'latin1');

/** Returns the real MIME type, or null when the content is not on the allow-list (or does not match its extension). */
export function detectMime(bytes: Uint8Array, fileName: string): string | null {
  const ext = fileName.toLowerCase().split('.').pop() ?? '';
  if (starts(bytes, ascii('%PDF-'))) return MIME.pdf;
  if (starts(bytes, [0xff, 0xd8, 0xff])) return MIME.jpg;
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return MIME.png;
  if (starts(bytes, ascii('RIFF')) && starts(bytes, ascii('WEBP'), 8)) return MIME.webp;
  if (starts(bytes, [0x50, 0x4b, 0x03, 0x04]) && contains(bytes, '[Content_Types].xml')) {
    if (ext === 'docx' && contains(bytes, 'word/')) return MIME.docx;
    if (ext === 'xlsx' && contains(bytes, 'xl/')) return MIME.xlsx;
    return null;
  }
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return ext === 'doc' ? MIME.doc : ext === 'xls' ? MIME.xls : null;
  }
  if (ext === 'csv') {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return text.includes('\u0000') ? null : MIME.csv;
    } catch {
      return null;
    }
  }
  return null;
}

/** JPEG: drops APP1 (EXIF/XMP, incl. GPS) and APP13 (IPTC) segments; image data is untouched. */
function stripJpeg(b: Uint8Array): Uint8Array {
  const out: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const marker = b[i + 1]!;
    if (marker === 0xda) break; // start of scan: the rest is image data
    const len = (b[i + 2]! << 8) | b[i + 3]!;
    if (marker !== 0xe1 && marker !== 0xed) out.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  out.push(b.subarray(i));
  return Buffer.concat(out);
}

/** PNG: drops eXIf and text chunks (tEXt, zTXt, iTXt). */
function stripPng(b: Uint8Array): Uint8Array {
  const out: Uint8Array[] = [b.subarray(0, 8)];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8;
  while (i + 12 <= b.length) {
    const len = view.getUint32(i);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt'].includes(type)) out.push(b.subarray(i, end));
    i = end;
  }
  return Buffer.concat(out);
}

/** WebP: drops EXIF and XMP chunks, clears their VP8X flags and fixes the RIFF size. */
function stripWebp(b: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 12;
  while (i + 8 <= b.length) {
    const type = String.fromCharCode(...b.subarray(i, i + 4));
    const len = view.getUint32(i + 4, true);
    const end = i + 8 + len + (len % 2);
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Uint8Array.from(b.subarray(i, end));
      if (type === 'VP8X') chunk[8] = chunk[8]! & ~0x0c;
      chunks.push(chunk);
    }
    i = end;
  }
  const body = Buffer.concat(chunks);
  const head = Buffer.from(b.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

export function stripImageMetadata(bytes: Uint8Array, mime: string): Uint8Array {
  if (mime === MIME.jpg) return stripJpeg(bytes);
  if (mime === MIME.png) return stripPng(bytes);
  if (mime === MIME.webp) return stripWebp(bytes);
  return bytes;
}

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

export const extensionOf = (mime: string) =>
  (Object.keys(MIME) as (keyof typeof MIME)[]).find((k) => MIME[k] === mime) ?? 'bin';
