import type { Metadata } from 'next';
import Link from 'next/link';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { Icon } from '@/components/dashboard/icons';
import { linkButton } from '@/components/site/link-button';
import { SITE_MODULES } from '@/components/site/modules';
import { PageHero } from '@/components/site/page-hero';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/fonctionnalites', t('site.features.title'), t('site.features.lead'));

export default function FeaturesPage() {
  return (
    <div className="sc-stagger flex flex-col gap-8">
      <PageHero title={t('site.features.title')} lead={t('site.features.lead')} />
      <ul className="sc-stagger grid gap-4 md:grid-cols-2">
        {SITE_MODULES.map((m) => (
          <li key={m.key}>
            <Card className="flex h-full gap-5 rounded-2xl p-6 sm:p-8">
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-navy-900 text-orange">
                <Icon name={m.icon} className="size-7" />
              </span>
              <div className="flex flex-col gap-2">
                <h2 className="flex flex-wrap items-center gap-2 font-heading text-h2 font-bold text-navy-900">
                  {t(`site.module.${m.key}`)}
                  {m.soon && (
                    <span className="rounded-full bg-navy-100 px-3 py-1 text-caption font-semibold text-navy">
                      {t('site.soon')}
                    </span>
                  )}
                </h2>
                <p className="text-body font-medium text-ink">{t(`site.module.${m.key}.text`)}</p>
                <p className="text-app text-muted-strong">{t(`site.module.${m.key}.more`)}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/signup" className={linkButton('primary')}>
          {t('site.final.cta')}
        </Link>
        <Link href="/tarifs" className={linkButton('ghost')}>
          {t('site.cta.pricing')}
        </Link>
      </div>
    </div>
  );
}
