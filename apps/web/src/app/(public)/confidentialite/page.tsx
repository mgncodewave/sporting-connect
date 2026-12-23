import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { LegalPage } from '@/components/site/legal-page';
import { PRIVACY_POLICY } from '@/lib/site/legal';
import { pageMeta } from '@/components/site/page-meta';

export const metadata: Metadata = pageMeta('/confidentialite', t('legal.privacy.title'), t('legal.privacy.lead'));

export default function Page() {
  return <LegalPage title={t('legal.privacy.title')} lead={t('legal.privacy.lead')} doc={PRIVACY_POLICY} />;
}
