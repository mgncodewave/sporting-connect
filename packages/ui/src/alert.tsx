import type { ReactNode } from 'react';
import { cx } from './cx';

const tones = {
  error: 'bg-error-100 text-error-strong',
  success: 'bg-success-100 text-success-strong',
  info: 'bg-navy-100 text-navy-900',
} as const;

export function Alert({ tone = 'info', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('animate-pop rounded-md px-4 py-3 text-app', tones[tone])}
    >
      {children}
    </div>
  );
}
