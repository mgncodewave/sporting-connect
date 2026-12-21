import type { ReactNode } from 'react';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { Logo } from './logo';

const modules = ['Adhésions', 'Finances', 'Documents', 'Réseau', 'Juridique'];

/** Auth layout, « floating cards » style (ADR 002): form card + brand hero card. */
export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-6 px-4 py-6 lg:px-8">
      <header className="sticky top-3 z-20 flex items-center justify-between gap-2 rounded-full border border-glass-line bg-glass px-4 py-1.5 shadow-float backdrop-blur-md">
        <Logo />
      </header>
      <main className="sc-stagger grid flex-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="flex flex-col justify-center rounded-2xl p-6 sm:p-10">
          <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900 sm:text-[2.5rem]">
            {title}
          </h1>
          {children}
        </Card>
        <section
          aria-label="Sporting Connect"
          className="relative hidden overflow-hidden rounded-2xl bg-navy-900 p-10 text-surface shadow-level3 lg:flex lg:flex-col lg:justify-between"
        >
          <span className="w-fit rounded-full bg-surface/10 px-4 py-2 text-caption">
            <span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-orange" />
            Clubs • Associations • Ligues • Fédérations
          </span>
          <div>
            <p className="font-heading text-display font-extrabold leading-none">
              Le sport,
              <br />
              <span className="text-orange">organisé.</span>
            </p>
            <p className="mt-4 max-w-sm text-body text-navy-100">{t('app.tagline')}</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {modules.map((m) => (
              <li
                key={m}
                className="relative rounded-full border border-surface/20 bg-navy-900/40 px-4 py-2 text-caption backdrop-blur transition-colors hover:bg-surface/10"
              >
                {m}
              </li>
            ))}
          </ul>
          <div aria-hidden className="absolute -top-12 -right-12 size-44 animate-drift-b rounded-full bg-orange/90" />
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative, strict CSP forbids next/image inline styles */}
          <img
            aria-hidden
            src="/brand/logo-mark.webp"
            alt=""
            width={240}
            height={93}
            className="absolute -right-24 -bottom-16 w-[28rem] max-w-none animate-spin-slow opacity-15 brightness-0 invert"
          />
        </section>
      </main>
    </div>
  );
}
