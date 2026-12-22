import { t } from '@sc/shared';

// Bar widths in 5 % steps: literal classes so Tailwind ships them (strict CSP forbids style attributes).
const WIDTHS = [
  'w-[0%]',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-[100%]',
] as const;

export interface BarItem {
  key: string;
  label: string;
  /** null = group under the aggregation threshold, never shown as a number (M11-05). */
  n: number | null;
}

/**
 * Horizontal bars for a breakdown (one hue: magnitude). The count is written on every row,
 * so the bar is never the only carrier of the value; masked groups read "< 5" with no bar.
 */
export function BarList({ items, caption }: { items: BarItem[]; caption: string }) {
  const max = Math.max(1, ...items.map((i) => i.n ?? 0));
  return (
    <ul aria-label={caption} className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 text-app">
          <span className="truncate text-ink">{i.label}</span>
          <span aria-hidden className="h-3 rounded-full bg-navy-100">
            {i.n !== null && (
              <span
                className={`block h-full rounded-full bg-navy-500 ${WIDTHS[Math.max(1, Math.round((i.n / max) * 20))]}`}
              />
            )}
          </span>
          <span className="min-w-10 text-right font-semibold text-navy-900 tabular-nums">
            {i.n === null ? t('stats.masked') : i.n}
          </span>
        </li>
      ))}
    </ul>
  );
}
