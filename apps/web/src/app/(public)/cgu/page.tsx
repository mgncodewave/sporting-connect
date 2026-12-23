import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { LegalPage } from '@/components/site/legal-page';
import { TERMS } from '@/lib/site/legal';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/cgu', t('legal.terms.title'), t('legal.terms.lead'));

export default function Page() {
  return <LegalPage title={t('legal.terms.title')} lead={t('legal.terms.lead')} doc={TERMS} />;
}
