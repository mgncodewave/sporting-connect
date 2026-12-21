import Link from 'next/link';

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link
      href={href}
      className="sc-shine inline-flex min-h-11 animate-pop items-center rounded-full bg-glass px-4 py-1 shadow-float backdrop-blur-xl transition-transform duration-(--duration-base) ease-(--ease-spring) hover:-rotate-2 hover:scale-105"
      aria-label="Sporting Connect — accueil"
    >
      {/* Plain <img>: next/image injects an inline style that the strict CSP (no unsafe-inline) blocks. Asset is pre-optimized WebP (240 px, 2x the displayed size). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.webp" alt="" width={240} height={93} className="h-9 w-auto" fetchPriority="high" />
    </Link>
  );
}
