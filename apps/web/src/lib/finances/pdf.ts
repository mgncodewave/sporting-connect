/**
 * Minimal one-page PDF writer (A4, Helvetica, WinAnsi). Enough for receipts, no dependency.
 * shortcut: no image or embedded font; add a library (or images) when receipts need the club logo (S5 storage).
 */

type Rgb = readonly [number, number, number];

const WIN_ANSI: Record<string, number> = {
  '€': 0x80,
  '’': 0x92,
  '‘': 0x91,
  '“': 0x93,
  '”': 0x94,
  '–': 0x96,
  '—': 0x97,
  '…': 0x85,
};

function encode(s: string): string {
  let out = '';
  for (const ch of s.replace(/[\u202f\u2009]/g, ' ')) {
    const code = WIN_ANSI[ch] ?? ch.codePointAt(0)!;
    const c = code <= 0xff ? String.fromCharCode(code) : '?';
    out += c === '(' || c === ')' || c === '\\' ? `\\${c}` : c;
  }
  return out;
}

const n = (v: number) => Number(v.toFixed(2)).toString();
const rgb = (c: Rgb) => c.map((v) => n(v / 255)).join(' ');

export class PdfPage {
  static readonly WIDTH = 595;
  static readonly HEIGHT = 842;
  private ops: string[] = [];

  text(x: number, y: number, size: number, value: string, opts: { bold?: boolean; color?: Rgb } = {}): this {
    this.ops.push(
      `BT /${opts.bold ? 'F2' : 'F1'} ${n(size)} Tf ${rgb(opts.color ?? [0, 0, 0])} rg ${n(x)} ${n(y)} Td (${encode(value)}) Tj ET`,
    );
    return this;
  }

  rect(x: number, y: number, w: number, h: number, color: Rgb): this {
    this.ops.push(`${rgb(color)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`);
    return this;
  }

  line(x1: number, y1: number, x2: number, y2: number, color: Rgb, width = 0.5): this {
    this.ops.push(`${rgb(color)} RG ${n(width)} w ${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`);
    return this;
  }

  toBytes(title: string): Uint8Array {
    const content = this.ops.join('\n');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PdfPage.WIDTH} ${PdfPage.HEIGHT}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      `<< /Title (${encode(title)}) /Producer (Sporting Connect) >>`,
    ];
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets: number[] = [];
    objects.forEach((o, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    // Every char is a single byte (latin1), so string offsets are byte offsets.
    return Uint8Array.from(out, (c) => c.charCodeAt(0));
  }
}
