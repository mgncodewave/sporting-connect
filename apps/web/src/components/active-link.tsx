'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentProps } from 'react';

/** True when `path` is `href` (or below it, unless exact) or below one of the `also` prefixes. */
export function isActive(path: string, href: string, exact = false, also: string[] = []): boolean {
  const under = (p: string) => path === p || path.startsWith(`${p}/`);
  return (exact ? path === href : under(href)) || also.some(under);
}

/**
 * Client-side link that marks itself current from the live URL: layouts are not re-rendered on client
 * navigation, so a server-computed `current` would go stale.
 */
export function ActiveLink({
  href,
  exact,
  also,
  ...rest
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string; exact?: boolean; also?: string[] }) {
  return <Link href={href} aria-current={isActive(usePathname(), href, exact, also) ? 'page' : undefined} {...rest} />;
}
