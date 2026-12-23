import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { LegalPage } from '@/components/site/legal-page';
import { LEGAL_NOTICE } from '@/lib/site/legal';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/mentions-legales', t('legal.notice.title'), t('legal.notice.lead'));

export default function Page() {
  return <LegalPage title={t('legal.notice.title')} lead={t('legal.notice.lead')} doc={LEGAL_NOTICE} />;
}
