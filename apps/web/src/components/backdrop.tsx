import { PointerGlow } from './pointer-glow';

// Static class lists so Tailwind can see them: position, size, colour, delay, duration of each floating particle.
const particles = [
  'left-[6%] size-2 bg-orange [animation-delay:0s] [animation-duration:14s]',
  'left-[14%] size-3 bg-sport-blue/70 [animation-delay:-4s] [animation-duration:18s]',
  'left-[23%] size-1.5 bg-navy-500/60 [animation-delay:-9s] [animation-duration:12s]',
  'left-[31%] size-2.5 bg-orange/80 [animation-delay:-2s] [animation-duration:20s]',
  'left-[42%] size-2 bg-sport-blue/60 [animation-delay:-12s] [animation-duration:16s]',
  'left-[51%] size-3 bg-orange/70 [animation-delay:-7s] [animation-duration:22s]',
  'left-[60%] size-1.5 bg-navy-500/60 [animation-delay:-1s] [animation-duration:13s]',
  'left-[68%] size-2 bg-orange [animation-delay:-10s] [animation-duration:17s]',
  'left-[76%] size-3 bg-sport-blue/70 [animation-delay:-5s] [animation-duration:19s]',
  'left-[84%] size-2 bg-orange/80 [animation-delay:-14s] [animation-duration:15s]',
  'left-[91%] size-1.5 bg-navy-500/60 [animation-delay:-3s] [animation-duration:21s]',
  'left-[97%] size-2.5 bg-orange/70 [animation-delay:-8s] [animation-duration:18s]',
];

/**
 * Living background (ADR 004), CSS/SVG only, decorative:
 * colour mesh, a running track with two runners, rising particles, the logo turning, and a glow that follows the pointer.
 * Perf: only transform/opacity animate (compositor); logo-mark.webp is the logo with a transparent background, no blend modes.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-1/4 -left-1/4 size-[70vmax] animate-drift-a rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-navy-500)_38%,transparent),transparent)]" />
      <div className="absolute -right-1/4 -bottom-1/3 size-[65vmax] animate-drift-b rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-orange)_45%,transparent),transparent)]" />
      <div className="absolute top-1/4 left-1/2 size-[50vmax] animate-drift-c rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-sport-blue)_35%,transparent),transparent)]" />
      <div className="absolute -top-1/4 right-0 size-[40vmax] animate-drift-a rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-orange)_30%,transparent),transparent)] [animation-delay:-12s]" />

      {/* Running track: lanes drawn as dashes that flow, two runners lapping it. */}
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full text-navy-900"
      >
        <g fill="none" stroke="currentColor">
          <ellipse cx="500" cy="300" rx="430" ry="230" strokeOpacity="0.08" strokeWidth="2" />
          <ellipse
            cx="500"
            cy="300"
            rx="380"
            ry="190"
            strokeOpacity="0.1"
            strokeWidth="2"

            strokeDasharray="14 18"
          />
          <ellipse cx="500" cy="300" rx="330" ry="150" strokeOpacity="0.08" strokeWidth="2" />
          <ellipse
            cx="500"
            cy="300"
            rx="280"
            ry="110"
            strokeOpacity="0.1"
            strokeWidth="2"

            strokeDasharray="10 22"
          />
        </g>
        <g className="motion-reduce:hidden">
          <circle r="9" className="fill-orange">
            <animateMotion dur="14s" repeatCount="indefinite" path="M920 300a420 220 0 1 0-840 0a420 220 0 1 0 840 0" />
          </circle>
          <circle r="7" className="fill-sport-blue">
            <animateMotion dur="19s" repeatCount="indefinite" path="M780 300a280 110 0 1 1-560 0a280 110 0 1 1 560 0" />
          </circle>
        </g>
      </svg>

      <div className="absolute top-1/2 left-1/2 -translate-1/2 animate-float">
        {/* eslint-disable-next-line @next/next/no-img-element -- plain img: next/image inline styles break the strict CSP */}
        <img
          src="/brand/logo-mark.webp"
          alt=""
          width={240}
          height={93}
          className="w-[78vmin] max-w-none animate-spin-slow opacity-25"
        />
      </div>

      <ul className="absolute inset-0">
        {particles.map((c) => (
          <li key={c} className={`absolute -bottom-4 animate-rise-up rounded-full ${c}`} />
        ))}
      </ul>

      <PointerGlow />
    </div>
  );
}
