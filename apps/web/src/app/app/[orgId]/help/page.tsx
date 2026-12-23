import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { HELP } from '@/lib/help/content';

export const metadata: Metadata = { title: t('help.title') };

/** In-app help: one section per module; the header "Help" button links to #<module>. Static content. */
export default function HelpPage() {
  return (
    <div className="sc-stagger flex flex-col gap-6">
      <Card id="contents" className="rounded-2xl p-6 sm:p-8">
        <h1 className="font-heading text-display font-light leading-none tracking-tight text-navy-900">
          {t('help.title')}
        </h1>
        <p className="mt-3 max-w-2xl text-app text-muted-strong">{t('help.intro')}</p>
        <nav aria-label={t('help.contents')} className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {HELP.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-app text-navy-900 hover:border-line-strong"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Card>

      {HELP.map((s) => (
        <Card key={s.id} id={s.id} className="flex scroll-mt-6 flex-col gap-5 rounded-2xl p-6 sm:p-8">
          <div>
            <h2 className="font-heading text-h2 font-bold text-navy-900">{s.title}</h2>
            <p className="mt-2 max-w-2xl text-app text-ink">{s.summary}</p>
          </div>

          <section className="flex flex-col gap-4">
            <h3 className="font-heading text-h3 font-bold text-navy-900">{t('help.howTo')}</h3>
            {s.tasks.map((task) => (
              <div key={task.title}>
                <h4 className="text-app font-semibold text-navy-900">{task.title}</h4>
                <ol className="mt-1 list-decimal space-y-1 pl-6 text-app text-ink">
                  {task.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </section>

          <section>
            <h3 className="font-heading text-h3 font-bold text-navy-900">{t('help.who')}</h3>
            <p className="mt-1 text-app text-ink">{s.who}</p>
          </section>

          <section>
            <h3 className="font-heading text-h3 font-bold text-navy-900">{t('help.faq')}</h3>
            <dl className="mt-1 flex flex-col gap-3">
              {s.faq.map((f) => (
                <div key={f.q}>
                  <dt className="text-app font-semibold text-navy-900">{f.q}</dt>
                  <dd className="text-app text-ink">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>

          <a href="#contents" className="inline-flex min-h-11 w-fit items-center text-app text-link underline">
            {t('help.top')}
          </a>
        </Card>
      ))}
    </div>
  );
}
