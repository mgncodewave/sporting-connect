import type { ReactNode } from 'react';

export interface PillNavItem {
  href: string;
  label: string;
  current?: boolean;
  disabled?: boolean;
  /** Current only on this exact URL (not its sub-pages). */
  exact?: boolean;
  /** Other URL prefixes that make this item current. */
  also?: string[];
}

const linkClass =
  'inline-flex min-h-11 items-center rounded-full px-5 text-app font-medium text-ink transition-[background-color,color,transform] duration-(--duration-base) hover:bg-canvas active:scale-95 aria-[current=page]:bg-navy-900 aria-[current=page]:text-surface';

/**
 * Navigation en pills (style de référence) : pill active marine foncé (via aria-current).
 * `renderLink` lets the app render its router link (client navigation, live current state).
 */
export function PillNav({
  items,
  label,
  renderLink,
}: {
  items: PillNavItem[];
  label: string;
  renderLink?: (item: PillNavItem, className: string) => ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className="overflow-x-auto [scrollbar-width:none] max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
    >
      <ul className="flex w-max gap-1 rounded-full bg-glass p-1.5 shadow-float backdrop-blur-xl">
        {items.map((it) => (
          <li key={it.href}>
            {it.disabled ? (
              <span
                aria-disabled="true"
                className="inline-flex min-h-11 items-center rounded-full px-5 text-app text-muted"
              >
                {it.label}
              </span>
            ) : (
              (renderLink?.(it, linkClass) ?? (
                <a href={it.href} aria-current={it.current ? 'page' : undefined} className={linkClass}>
                  {it.label}
                </a>
              ))
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
