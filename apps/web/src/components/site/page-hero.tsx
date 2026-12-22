import type { ReactNode } from 'react';

/** Title band of the inner showcase pages: navy hero card with the brand's orange disc. */
export function PageHero({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-navy-900 px-6 py-10 text-surface shadow-level3 sm:px-12">
      <div className="relative z-10 flex max-w-2xl flex-col gap-4">
        <h1 className="font-heading text-display leading-tight font-extrabold">{title}</h1>
        <p className="text-body text-navy-100">{lead}</p>
        {children}
      </div>
      <div
        aria-hidden
        className="absolute -top-20 -right-20 size-32 animate-drift-b rounded-full bg-orange/90 sm:-top-14 sm:-right-14 sm:size-44"
      />
      <div
        aria-hidden
        className="absolute -right-24 -bottom-32 size-72 animate-drift-a rounded-full border-[2rem] border-navy-500/40"
      />
    </section>
  );
}
