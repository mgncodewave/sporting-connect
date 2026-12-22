'use client';

import { ViewTransition } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Cross-fades page content on every client navigation (View Transitions API, ADR 004).
 * The key makes old and new pages an exit/enter pair; layouts around it (header, pill nav) stay still.
 * Browsers without the API, and reduced-motion users, get an instant swap (see globals.css).
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition key={usePathname()} enter="sc-page-in" exit="sc-page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
