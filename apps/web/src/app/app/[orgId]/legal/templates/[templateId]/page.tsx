import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { t, templateVariables, uuidSchema } from '@sc/shared';
import { Card } from '@sc/ui';
import { TemplateFiller } from '@/components/template-filler';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('legal.templates') };

/** M09-02: filled in the browser and printed; typed values are never sent to the server. */
export default async function LegalTemplatePage({ params }: PageProps<'/app/[orgId]/legal/templates/[templateId]'>) {
  const { orgId, templateId } = await params;
  if (!uuidSchema.safeParse(templateId).success) notFound();
  const { supabase, org } = await getOrgContext(orgId);
  const { data: tpl, error } = await supabase
    .from('legal_templates')
    .select('name, template_body, variables, version')
    .eq('id', templateId)
    .eq('country_id', org.country_id)
    .maybeSingle();
  if (error) throw new Error('legal.load_failed');
  if (!tpl) notFound();

  return (
    <Card className="sc-stagger mx-auto w-full max-w-4xl rounded-2xl p-8">
      <Link
        href={`/app/${org.id}/legal/templates`}
        className="inline-flex min-h-11 items-center text-app text-link hover:underline print:hidden"
      >
        ← {t('legal.back')}
      </Link>
      <h1 className="font-heading text-h1 font-light tracking-tight text-navy-900 print:hidden">{tpl.name}</h1>
      <TemplateFiller
        body={tpl.template_body}
        variables={templateVariables(tpl.variables)}
        defaults={{ organization_name: org.name }}
      />
    </Card>
  );
}
