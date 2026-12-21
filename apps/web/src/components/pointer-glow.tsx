'use client';

import { useEffect, useRef } from 'react';

/** Soft orange light following the pointer (desktop only). CSSOM custom properties are allowed by the strict CSP. */
export function PointerGlow() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--gx', `${e.clientX}px`);
        el.style.setProperty('--gy', `${e.clientY}px`);
        el.dataset.on = '';
      });
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div
      ref={ref}
      className="absolute inset-0 opacity-0 transition-opacity duration-(--duration-slow) data-on:opacity-100 bg-[radial-gradient(28rem_circle_at_var(--gx)_var(--gy),color-mix(in_srgb,var(--color-orange)_22%,transparent),transparent_70%)]"
    />
  );
}
