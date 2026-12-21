import type { Metadata } from 'next';
import { t } from '@sc/shared';
import { Card } from '@sc/ui';
import { OrgWizard, type WizardCountry, type WizardDiscipline } from '@/components/org-wizard';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: t('wizard.title') };

export default async function NewOrganizationPage() {
  const supabase = await createSupabaseServerClient();
  const [countries, disciplines] = await Promise.all([
    supabase
      .from('countries')
      .select('code, name, currency_code, default_locale, timezone')
      .order('name')
      .returns<WizardCountry[]>(),
    supabase.from('disciplines').select('code, name').order('name').returns<WizardDiscipline[]>(),
  ]);
  if (countries.error || disciplines.error) throw new Error('wizard.load_failed');

  return (
    <Card className="mx-auto max-w-3xl rounded-2xl p-6 sm:p-10">
      <h1 className="mb-6 text-h1 font-bold text-navy-900">{t('wizard.title')}</h1>
      <OrgWizard
        countries={countries.data}
        disciplines={disciplines.data}
        timezones={Intl.supportedValuesOf('timeZone')}
      />
    </Card>
  );
}
