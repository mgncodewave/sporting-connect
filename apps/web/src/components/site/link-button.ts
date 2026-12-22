import { cx } from '@sc/ui';

type Variant = 'primary' | 'dark' | 'ghost' | 'light';

// Same look as @sc/ui Button, for links. Contrast rule: text on orange is navy, never white.
const variants: Record<Variant, string> = {
  primary: 'sc-shine bg-orange text-navy-900 hover:bg-orange-600',
  dark: 'bg-navy-900 text-surface hover:bg-navy',
  ghost: 'border border-line bg-surface text-navy-900 hover:border-line-strong',
  light: 'border border-surface/40 text-surface hover:bg-surface/10',
};

export function linkButton(variant: Variant = 'primary', className?: string): string {
  return cx(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-app font-semibold whitespace-nowrap',
    'transition-[background-color,transform] duration-(--duration-fast) active:scale-95',
    variants[variant],
    className,
  );
}
