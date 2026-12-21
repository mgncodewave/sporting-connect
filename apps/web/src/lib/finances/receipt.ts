import { formatMoney, t } from '@sc/shared';
import { PdfPage } from './pdf';

export interface ReceiptData {
  org: {
    name: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    registration: string | null;
  };
  locale: string;
  currency: string;
  number: string;
  paidAt: string; // ISO
  timezone: string;
  member: { name: string; number: string };
  plan: { name: string; season: string | null };
  amount: number;
  method: string;
  providerRef: string | null;
  remaining: number;
}

const NAVY = [11, 45, 107] as const;
const ORANGE = [255, 122, 0] as const;
const GREY = [90, 99, 115] as const;
const LINE = [214, 220, 230] as const;

/** M06-05: numbered receipt. Text only (see pdf.ts); amounts formatted with the club's locale and currency. */
export function receiptPdf(d: ReceiptData): Uint8Array {
  const money = (v: number) => formatMoney(v, d.currency, d.locale);
  const date = new Intl.DateTimeFormat(d.locale, { timeZone: d.timezone, dateStyle: 'long' }).format(
    new Date(d.paidAt),
  );
  const p = new PdfPage();
  const L = 56;
  p.rect(0, PdfPage.HEIGHT - 8, PdfPage.WIDTH, 8, ORANGE);
  p.text(L, 770, 20, d.org.name, { bold: true, color: NAVY });
  let y = 752;
  for (const info of [d.org.address, [d.org.phone, d.org.email].filter(Boolean).join(' · '), d.org.registration]) {
    if (info) {
      p.text(L, y, 9, info, { color: GREY });
      y -= 13;
    }
  }
  p.text(L, 680, 26, t('receipt.title'), { bold: true, color: NAVY });
  p.text(L, 660, 11, `${t('receipt.number')} ${d.number}  ·  ${date}`, { color: GREY });
  p.line(L, 640, PdfPage.WIDTH - L, 640, LINE);

  const rows: [string, string][] = [
    [t('receipt.receivedFrom'), `${d.member.name} (${d.member.number})`],
    [t('receipt.for'), [d.plan.name, d.plan.season].filter(Boolean).join(' · ')],
    [t('receipt.method'), [t(`paymentMethod.${d.method}`), d.providerRef].filter(Boolean).join(' · ')],
    [t('receipt.remaining'), money(d.remaining)],
  ];
  y = 610;
  for (const [label, value] of rows) {
    p.text(L, y, 10, label, { color: GREY });
    p.text(L + 150, y, 11, value);
    y -= 26;
  }
  p.rect(L, y - 40, PdfPage.WIDTH - 2 * L, 56, [255, 242, 230]);
  p.text(L + 16, y - 10, 11, t('receipt.amount'), { color: NAVY });
  p.text(L + 16, y - 30, 20, money(d.amount), { bold: true, color: NAVY });
  p.line(L, 90, PdfPage.WIDTH - L, 90, LINE);
  p.text(L, 72, 8, t('receipt.footer'), { color: GREY });
  return p.toBytes(`${t('receipt.title')} ${d.number}`);
}
