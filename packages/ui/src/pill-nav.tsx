import { cx } from './cx';

export interface PillNavItem {
  href: string;
  label: string;
  current?: boolean;
  disabled?: boolean;
}

/** Navigation en pills (style de référence) : pill active marine foncé. Liens rendus par l'app via `renderLink`. */
export function PillNav({ items, label }: { items: PillNavItem[]; label: string }) {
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
              <a
                href={it.href}
                aria-current={it.current ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center rounded-full px-5 text-app font-medium transition-[background-color,color,transform] duration-(--duration-base) active:scale-95',
                  it.current ? 'bg-navy-900 text-surface' : 'text-ink hover:bg-canvas',
                )}
              >
                {it.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
