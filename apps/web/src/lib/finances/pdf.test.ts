import { describe, expect, it } from 'vitest';
import { PdfPage } from './pdf';

const str = (b: Uint8Array) => String.fromCharCode(...b);

describe('PdfPage', () => {
  const pdf = str(new PdfPage().text(10, 10, 12, 'Reçu (n°1) 25 000 FCFA – €\u202f\\', { bold: true }).toBytes('Reçu'));

  it('writes a well-formed single page PDF with a valid cross-reference table', () => {
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    const xref = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(xref, xref + 4)).toBe('xref');
    const offsets = [...pdf.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(7);
    offsets.forEach((o, i) => expect(pdf.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });

  it('escapes PDF delimiters and encodes text in WinAnsi', () => {
    expect(pdf).toContain('(Re\xe7u \\(n\xb01\\) 25 000 FCFA \x96 \x80 \\\\) Tj');
  });
});
