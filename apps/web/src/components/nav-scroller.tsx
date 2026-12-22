'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** On narrow screens the pill nav scrolls sideways: bring the current page's pill into view. */
export function NavScroller({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, []);
  return (
    <div ref={ref} className="min-w-0">
      {children}
    </div>
  );
}
