import type { HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cx('rounded-xl border border-surface/70 bg-surface/90 p-6 shadow-float backdrop-blur', className)}
    />
  );
}
