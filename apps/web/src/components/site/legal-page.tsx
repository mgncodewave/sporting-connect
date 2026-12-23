import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import type { LegalDoc } from '@/lib/site/legal';
import { PageHero } from './page-hero';

/** Shared layout of the legal pages: hero, draft notice, numbered sections. */
export function LegalPage({ title, lead, doc }: { title: string; lead: string; doc: LegalDoc }) {
  const updated = new Date(doc.updated).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
  return (
    <div className="sc-stagger flex flex-col gap-8">
      <PageHero title={title} lead={lead} />
      <Card className="mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-2xl p-6 sm:p-10">
        <p className="text-caption text-muted-strong">{t('legal.updated').replace('{date}', updated)}</p>
        <p role="note" className="rounded-lg bg-orange-100 px-4 py-3 text-app text-navy-900">
          {t('legal.draft')}
        </p>
        {doc.sections.map((s, i) => (
          <section key={s.heading} className="flex flex-col gap-2">
            <h2 className="font-heading text-h3 font-bold text-navy-900">
              {i + 1}. {s.heading}
            </h2>
            {s.paragraphs.map((p) => (
              <p key={p} className="text-app text-ink">
                {p}
              </p>
            ))}
          </section>
        ))}
      </Card>
    </div>
  );
}
