import type { Metadata } from 'next';
import { t, VISIBILITIES } from '@sc/shared';
import { Card, TextField } from '@sc/ui';
import { SelectField } from '@/components/select-field';
import { SimpleForm } from '@/components/simple-form';
import { saveNetworkProfileAction } from '@/lib/network/actions';
import { getOrgContext } from '@/lib/org/context';

export const metadata: Metadata = { title: t('network.profile') };

/** M08-02: what the organization shows to the network (managed by organization.write). */
export default async function NetworkProfilePage({ params }: PageProps<'/app/[orgId]/network/profile'>) {
  const { orgId } = await params;
  const { supabase, org, can } = await getOrgContext(orgId);
  const [vis, prof] = await Promise.all([
    supabase.from('organizations').select('visibility').eq('id', org.id).single(),
    supabase
      .from('organization_profiles')
      .select('description, city, show_email, show_phone')
      .eq('organization_id', org.id)
      .maybeSingle(),
  ]);
  if (vis.error || prof.error) throw new Error('network.load_failed');
  const p = prof.data;

  return (
    <Card className="sc-stagger mx-auto w-full max-w-3xl rounded-2xl p-8">
      <h1 className="mb-6 font-heading text-h1 font-light tracking-tight text-navy-900">{t('network.profile')}</h1>
      {!can('organization.write') ? (
        <p className="text-app text-muted-strong">{t('network.profileReadOnly')}</p>
      ) : (
        <SimpleForm
          action={saveNetworkProfileAction}
          fields={{ organizationId: org.id }}
          submit={t('network.saveProfile')}
          className="grid grid-cols-[minmax(0,1fr)] gap-4"
        >
          <SelectField id="np-vis" name="visibility" label={t('network.visibility')} defaultValue={vis.data.visibility}>
            {VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {t(`visibility.${v}`)}
              </option>
            ))}
          </SelectField>
          <TextField id="np-city" name="city" defaultValue={p?.city ?? ''} label={t('network.city')} maxLength={80} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="np-desc" className="text-app font-medium text-ink">
              {t('network.description')}
            </label>
            <textarea
              id="np-desc"
              name="description"
              maxLength={1000}
              rows={5}
              defaultValue={p?.description ?? ''}
              className="w-full rounded-xl border border-line bg-surface p-3 text-body text-ink hover:border-line-strong"
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-app">
            <input
              type="checkbox"
              name="showEmail"
              defaultChecked={p?.show_email ?? false}
              className="size-5 accent-navy-900"
            />
            {t('network.showEmail')}
          </label>
          <label className="flex min-h-11 items-center gap-3 text-app">
            <input
              type="checkbox"
              name="showPhone"
              defaultChecked={p?.show_phone ?? false}
              className="size-5 accent-navy-900"
            />
            {t('network.showPhone')}
          </label>
        </SimpleForm>
      )}
    </Card>
  );
}
