'use client';

import { useActionState, useState } from 'react';
import { formatMoney, t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { updateOrganizationAction } from '@/lib/org/actions';
import type { FormState } from '@/lib/forms';
import type { OrgRow } from '@/lib/org/context';
import { SelectField } from './select-field';

const languageName = (l: string) => new Intl.DisplayNames([l], { type: 'language' }).of(l) ?? l;

export function OrgSettingsForm({ org, editable, timezones }: { org: OrgRow; editable: boolean; timezones: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateOrganizationAction, {});
  const [locale, setLocale] = useState(org.locale);
  const [timezone, setTimezone] = useState(org.timezone);
  const cc = org.countries?.code;
  const locales = [...new Set([org.locale, ...(cc ? [`fr-${cc}`, `en-${cc}`] : []), 'fr', 'en'])];
  const zones = timezones.includes(org.timezone) ? timezones : [org.timezone, ...timezones];
  // Live preview of what the choice changes: dates, times and amounts across the app.
  const preview = `${new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short', timeZone: timezone }).format(new Date())} · ${formatMoney(15000, org.currency_code, locale)}`;
  const fe = state.fieldErrors ?? {};
  const f = (k: string) => fe[k] && t(fe[k]);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="organizationId" value={org.id} />
      <fieldset disabled={!editable} className="contents">
        <TextField
          id="s-name"
          name="name"
          required
          label={t('org.name')}
          defaultValue={org.name}
          error={f('name')}
          className="sm:col-span-2"
        />
        <TextField
          id="s-short"
          name="shortName"
          label={t('org.shortName')}
          defaultValue={org.short_name ?? ''}
          error={f('shortName')}
        />
        <TextField
          id="s-reg"
          name="registrationNumber"
          label={t('org.registrationNumber')}
          defaultValue={org.registration_number ?? ''}
          error={f('registrationNumber')}
        />
        <TextField
          id="s-founded"
          name="foundedOn"
          type="date"
          label={t('org.foundedOn')}
          defaultValue={org.founded_on ?? ''}
          error={f('foundedOn')}
        />
        <TextField
          id="s-email"
          name="email"
          type="email"
          label={t('org.email')}
          defaultValue={org.email ?? ''}
          error={f('email')}
        />
        <TextField
          id="s-phone"
          name="phone"
          type="tel"
          label={t('org.phone')}
          hint={t('org.phoneHint')}
          defaultValue={org.phone ?? ''}
          error={f('phone')}
        />
        <TextField
          id="s-color"
          name="primaryColor"
          type="color"
          label={t('org.primaryColor')}
          defaultValue={org.primary_color ?? undefined}
          error={f('primaryColor')}
        />
        <SelectField
          id="s-locale"
          name="locale"
          label={t('org.locale')}
          value={locale}
          onChange={(e) => setLocale(e.target.value)}
          error={f('locale')}
        >
          {locales.map((l) => (
            <option key={l} value={l}>
              {languageName(l)}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="s-tz"
          name="timezone"
          label={t('org.timezone')}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          error={f('timezone')}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll('_', ' ')}
            </option>
          ))}
        </SelectField>
        <p className="text-app text-muted-strong sm:col-span-2" aria-live="polite" suppressHydrationWarning>
          {t('settings.preview')} : {preview}
        </p>
      </fieldset>
      <div className="flex flex-col gap-3 sm:col-span-2">
        {state.error && <Alert tone="error">{t(state.error)}</Alert>}
        {state.success && <Alert tone="success">{t(state.success)}</Alert>}
        {editable ? (
          <Button type="submit" loading={pending} className="self-start">
            {t('settings.save')}
          </Button>
        ) : (
          <p className="text-app text-muted-strong">{t('settings.readOnly')}</p>
        )}
      </div>
    </form>
  );
}
