/** The logo has an opaque white background: mix-blend-multiply makes it vanish on the light canvas.
 * Living background (ADR 004): drifting colour halos + the logo slowly turning. CSS only, transform-animated, decorative. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-1/4 -left-1/4 size-[70vmax] animate-drift-a rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-navy-500)_22%,transparent),transparent)]" />
      <div className="absolute -right-1/4 -bottom-1/3 size-[65vmax] animate-drift-b rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-orange)_28%,transparent),transparent)]" />
      <div className="absolute top-1/3 left-1/2 size-[45vmax] animate-drift-c rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-sport-blue)_24%,transparent),transparent)]" />
      {/* eslint-disable-next-line @next/next/no-img-element -- plain img: next/image inline styles break the strict CSP */}
      <img
        src="/brand/logo.webp"
        alt=""
        width={240}
        height={93}
        className="absolute top-1/2 left-1/2 w-[80vmin] max-w-none -translate-1/2 animate-spin-slow opacity-[0.14] mix-blend-multiply"
      />
    </div>
  );
}
