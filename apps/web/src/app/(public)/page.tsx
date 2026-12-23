import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { Icon } from '@/components/dashboard/icons';
import { linkButton } from '@/components/site/link-button';
import { SITE_MODULES } from '@/components/site/modules';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = {
  ...pageMeta('/', `Sporting Connect — ${t('app.tagline')}`, t('site.hero.lead')),
  title: { absolute: `Sporting Connect — ${t('app.tagline')}` },
};

const chips = ['members', 'finances', 'documents', 'network', 'legal'] as const;
const values = ['collaboration', 'reliability', 'performance', 'innovation'] as const;

/** Showcase home (maquette « home »), adapted to the floating-cards style. */
export default function HomePage() {
  return (
    <div className="sc-stagger flex flex-col gap-16">
      <section className="relative overflow-hidden rounded-2xl bg-navy-900 px-6 py-12 text-surface shadow-level3 sm:px-12 sm:py-16">
        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <span className="w-fit rounded-full bg-surface/10 px-4 py-2 text-caption">
              <span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-orange" />
              {t('site.hero.eyebrow')}
            </span>
            <h1 className="font-heading text-display font-extrabold leading-tight">
              {t('site.hero.title')} <span className="text-orange">{t('site.hero.accent')}</span>{' '}
              {t('site.hero.titleEnd')}
            </h1>
            <p className="max-w-xl text-body text-navy-100">{t('site.hero.lead')}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className={linkButton('primary')}>
                {t('site.cta.start')}
              </Link>
              <Link href="/tarifs" className={linkButton('light')}>
                {t('site.cta.pricing')}
              </Link>
            </div>
          </div>
          <ul aria-label={t('site.modules.title')} className="sc-stagger hidden flex-col items-end gap-3 lg:flex">
            {chips.map((k, i) => (
              <li
                key={k}
                className={`flex items-center gap-3 transition-transform duration-(--duration-base) hover:-translate-x-1 rounded-full border border-surface/20 bg-navy-900/60 px-5 py-3 text-app font-semibold backdrop-blur ${
                  ['mr-16', 'mr-2', 'mr-24', 'mr-6', 'mr-14'][i]
                }`}
              >
                <span className="grid size-9 place-items-center rounded-full bg-orange text-navy-900">
                  <Icon name={SITE_MODULES.find((m) => m.key === k)!.icon} />
                </span>
                {t(`site.module.${k}`)}
              </li>
            ))}
          </ul>
        </div>
        <div
          aria-hidden
          className="absolute -top-20 -right-20 size-36 animate-drift-b rounded-full bg-orange/90 sm:-top-16 sm:-right-16 sm:size-56"
        />
        <div
          aria-hidden
          className="absolute -right-40 -bottom-40 size-[28rem] animate-drift-a rounded-full border-[2.5rem] border-navy-500/40"
        />
        {/* Decorative watermark as a CSS background: no image element to describe or size (D-05). */}
        <div
          aria-hidden
          className="absolute -bottom-20 -left-24 aspect-[240/93] w-[30rem] animate-spin-slow bg-[url(/brand/logo-mark.webp)] bg-contain bg-no-repeat opacity-10 brightness-0 invert"
        />
      </section>

      <section aria-labelledby="modules-title" className="flex flex-col gap-8">
        <h2 id="modules-title" className="text-center font-heading text-h1 font-light tracking-tight text-navy-900">
          {t('site.modules.title')}
        </h2>
        <ul className="sc-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SITE_MODULES.map((m) => (
            <li key={m.key}>
              <Card className="flex h-full flex-col gap-3 rounded-xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-12 place-items-center rounded-full bg-orange-100 text-orange-strong">
                    <Icon name={m.icon} className="size-6" />
                  </span>
                  {m.soon && (
                    <span className="rounded-full bg-navy-100 px-3 py-1 text-caption font-semibold text-navy">
                      {t('site.soon')}
                    </span>
                  )}
                </div>
                <h3 className="font-heading text-h3 font-bold text-navy-900">{t(`site.module.${m.key}`)}</h3>
                <p className="text-app text-muted-strong">{t(`site.module.${m.key}.text`)}</p>
              </Card>
            </li>
          ))}
        </ul>
        <Link href="/fonctionnalites" className={linkButton('ghost', 'self-center')}>
          {t('site.cta.features')}
        </Link>
      </section>

      <section aria-labelledby="steps-title" className="flex flex-col gap-8">
        <h2 id="steps-title" className="text-center font-heading text-h1 font-light tracking-tight text-navy-900">
          {t('site.steps.title')}
        </h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n}>
              <Card className="flex h-full gap-4 rounded-xl">
                <span aria-hidden className="font-heading text-display leading-none font-extrabold text-orange-text">
                  {n}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-heading text-h4 font-bold text-navy-900">{t(`site.step.${n}`)}</h3>
                  <p className="text-app text-muted-strong">{t(`site.step.${n}.text`)}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="values-title"
        className="grid gap-6 rounded-2xl bg-navy-900 p-6 text-surface shadow-level3 sm:p-10 lg:grid-cols-[1fr_2fr]"
      >
        <h2 id="values-title" className="font-heading text-h1 font-light tracking-tight">
          {t('site.values.title')}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {values.map((v) => (
            <li
              key={v}
              className="rounded-xl border border-surface/15 bg-surface/5 p-5 transition-colors hover:bg-surface/10"
            >
              <h3 className="flex items-center gap-2 font-heading text-h4 font-bold">
                <span aria-hidden className="size-2 rounded-full bg-orange" />
                {t(`site.value.${v}`)}
              </h3>
              <p className="mt-2 text-app text-navy-100">{t(`site.value.${v}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative flex flex-col items-center gap-6 overflow-hidden rounded-2xl bg-orange px-6 py-12 text-center text-navy-900 shadow-level3">
        <h2 className="relative z-10 max-w-2xl font-heading text-display leading-tight font-extrabold">
          {t('site.final.title')}
        </h2>
        <Link href="/signup" className={linkButton('dark', 'relative z-10')}>
          {t('site.final.cta')}
        </Link>
        <div aria-hidden className="absolute -bottom-24 -left-16 size-64 animate-drift-c rounded-full bg-orange-600" />
        <div aria-hidden className="absolute -top-20 -right-10 size-48 animate-drift-a rounded-full bg-orange-100/40" />
      </section>
    </div>
  );
}
