'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { t } from '@sc/shared';
import { helpIdForPath } from '@/lib/help/content';

/** Header "Help" button: opens the help section of the current screen. */
export function HelpLink({ base }: { base: string }) {
  const id = helpIdForPath(usePathname());
  return (
    <Link
      href={`${base}/help#${id}`}
      aria-label={t('help.buttonLabel')}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-glass-line bg-glass px-4 text-app font-semibold text-navy-900 shadow-float backdrop-blur-md"
    >
      <span aria-hidden className="font-heading font-bold">
        ?
      </span>
      <span className="hidden sm:inline">{t('help.button')}</span>
    </Link>
  );
}
