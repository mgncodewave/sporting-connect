import Link from 'next/link';

/** Transparent logo (logo-mark.webp): no white box on glass or coloured backgrounds. */
export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 animate-pop items-center rounded-full transition-transform duration-(--duration-base) ease-(--ease-spring) hover:-rotate-2 hover:scale-105"
      aria-label="Sporting Connect — accueil"
    >
      {/* Plain <img>: next/image injects an inline style that the strict CSP (no unsafe-inline) blocks. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-mark.webp"
        alt=""
        width={240}
        height={93}
        className="h-9 w-auto sm:h-11"
        fetchPriority="high"
      />
    </Link>
  );
}
