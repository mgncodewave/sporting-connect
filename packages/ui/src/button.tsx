import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

type Variant = 'primary' | 'dark' | 'ghost';

const variants: Record<Variant, string> = {
  // Orange + texte marine (règle de contraste : jamais de blanc sur orange).
  primary: 'sc-shine bg-orange text-navy-900 hover:bg-orange-600',
  dark: 'bg-navy-900 text-surface hover:bg-navy',
  ghost: 'bg-surface text-navy-900 border border-line hover:border-line-strong',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

export function Button({ variant = 'primary', loading = false, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-app font-semibold',
        'transition-[background-color,transform] duration-(--duration-fast) active:scale-95 disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        className,
      )}
    >
      {loading && (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
