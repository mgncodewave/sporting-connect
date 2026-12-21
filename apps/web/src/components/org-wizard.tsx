'use client';

import { useActionState, useState } from 'react';
import {
  ORGANIZATION_TYPES,
  disciplineCodesSchema,
  orgIdentitySchema,
  orgRegionalSchema,
  t,
  type MessageKey,
  type OrganizationType,
} from '@sc/shared';
import { Alert, Button, TextField, cx } from '@sc/ui';
import { createOrganizationAction } from '@/lib/org/actions';
import type { FormState } from '@/lib/forms';
import { SelectField } from './select-field';

export interface WizardCountry {
  code: string;
  name: string;
  currency_code: string;
  default_locale: string;
  timezone: string;
}
export interface WizardDiscipline {
  code: string;
  name: string;
}

const STEPS: MessageKey[] = ['wizard.step1', 'wizard.step2', 'wizard.step3', 'wizard.step4', 'wizard.step5'];

function firstErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, MessageKey> {
  const out: Record<string, MessageKey> = {};
  for (const i of issues) out[String(i.path[0] ?? 'form')] ??= i.message as MessageKey;
  return out;
}

/** M02-01: 5-step onboarding. Steps 1–4 here; step 5 (2FA + invitations) follows creation. */
export function OrgWizard({
  countries,
  disciplines,
  timezones,
}: {
  countries: WizardCountry[];
  disciplines: WizardDiscipline[];
  timezones: string[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createOrganizationAction, {});
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, MessageKey>>({});
  const [type, setType] = useState<OrganizationType | ''>('');
  const [identity, setIdentity] = useState({
    name: '',
    shortName: '',
    registrationNumber: '',
    foundedOn: '',
    email: '',
    phone: '',
  });
  const [picked, setPicked] = useState<string[]>([]);
  const initial = countries[0];
  const [regional, setRegional] = useState({
    countryCode: initial?.code ?? '',
    locale: initial?.default_locale ?? '',
    timezone: initial?.timezone ?? '',
    currencyCode: initial?.currency_code ?? '',
  });

  const fe = { ...errors, ...(state.fieldErrors ?? {}) };
  const country = countries.find((c) => c.code === regional.countryCode);
  const locales = [...new Set([country?.default_locale, 'fr', 'en'].filter((v): v is string => Boolean(v)))];
  const currencies = [...new Set(countries.map((c) => c.currency_code))];

  function validate(current: number): boolean {
    if (current === 0) {
      setErrors(type ? {} : { type: 'org.typeRequired' });
      return Boolean(type);
    }
    const result =
      current === 1
        ? orgIdentitySchema.safeParse(identity)
        : current === 2
          ? disciplineCodesSchema.safeParse(picked)
          : orgRegionalSchema.safeParse(regional);
    // Array schema issues have an empty path: attach them to the disciplines field.
    setErrors(
      result.success
        ? {}
        : firstErrors(result.error.issues.map((i) => ({ ...i, path: i.path.length ? i.path : ['disciplineCodes'] }))),
    );
    return result.success;
  }

  function onCountry(code: string) {
    const c = countries.find((x) => x.code === code);
    setRegional(
      c
        ? { countryCode: c.code, locale: c.default_locale, timezone: c.timezone, currencyCode: c.currency_code }
        : { ...regional, countryCode: code },
    );
  }

  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        if (!validate(3)) e.preventDefault();
      }}
    >
      <ol className="grid grid-cols-5 gap-2" aria-label={t('wizard.title')}>
        {STEPS.map((key, i) => (
          <li key={key} className="flex flex-col gap-2" aria-current={i === step ? 'step' : undefined}>
            <span className={cx('h-2 rounded-full', i <= step ? 'bg-orange' : 'bg-line')} />
            <span
              className={cx('hidden text-caption sm:block', i === step ? 'font-semibold text-navy-900' : 'text-muted')}
            >
              {t(key)}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-caption text-muted-strong" aria-live="polite">
        {t('wizard.stepOf').replace('{n}', String(step + 1))} — {t(STEPS[step]!)}
      </p>

      {state.error && <Alert tone="error">{t(state.error)}</Alert>}

      {/* Step 1 — type */}
      <fieldset hidden={step !== 0} className="animate-slide-in flex flex-col gap-3">
        <legend className="mb-3 text-h3 font-bold text-navy-900">{t('wizard.typeQuestion')}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {ORGANIZATION_TYPES.map((v) => (
            <label
              key={v}
              className={cx(
                'flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-5 text-body font-semibold',
                type === v
                  ? 'border-navy-900 bg-navy-100 text-navy-900'
                  : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <input
                type="radio"
                name="type"
                value={v}
                checked={type === v}
                onChange={() => setType(v)}
                className="size-5 accent-navy-900"
              />
              {t(`org.type.${v}`)}
            </label>
          ))}
        </div>
        {fe.type && (
          <p role="alert" className="text-caption text-error-strong">
            {t(fe.type)}
          </p>
        )}
      </fieldset>

      {/* Step 2 — identity */}
      <fieldset hidden={step !== 1} className="animate-slide-in grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">{t('wizard.step2')}</legend>
        <TextField
          id="name"
          name="name"
          required
          className="sm:col-span-2"
          label={t('org.name')}
          value={identity.name}
          onChange={(e) => setIdentity({ ...identity, name: e.target.value })}
          error={fe.name && t(fe.name)}
        />
        {(
          [
            ['shortName', 'org.shortName', 'text'],
            ['registrationNumber', 'org.registrationNumber', 'text'],
            ['foundedOn', 'org.foundedOn', 'date'],
            ['email', 'org.email', 'email'],
          ] as const
        ).map(([k, label, inputType]) => (
          <TextField
            key={k}
            id={k}
            name={k}
            type={inputType}
            label={t(label)}
            value={identity[k]}
            onChange={(e) => setIdentity({ ...identity, [k]: e.target.value })}
            error={fe[k] && t(fe[k])}
          />
        ))}
        <TextField
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          label={t('org.phone')}
          hint={t('org.phoneHint')}
          value={identity.phone}
          onChange={(e) => setIdentity({ ...identity, phone: e.target.value })}
          error={fe.phone && t(fe.phone)}
        />
      </fieldset>

      {/* Step 3 — disciplines */}
      <fieldset hidden={step !== 2} className="animate-slide-in flex flex-col gap-3">
        <legend className="mb-1 text-h3 font-bold text-navy-900">{t('org.disciplines')}</legend>
        <p className="text-app text-muted-strong">{t('wizard.disciplinesHint')}</p>
        <div className="flex flex-wrap gap-2">
          {disciplines.map((d) => {
            const on = picked.includes(d.code);
            return (
              <label
                key={d.code}
                className={cx(
                  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-app',
                  on
                    ? 'border-navy-900 bg-navy-900 text-surface'
                    : 'border-line bg-surface text-ink hover:border-line-strong',
                )}
              >
                <input
                  type="checkbox"
                  name="disciplineCodes"
                  value={d.code}
                  checked={on}
                  onChange={() => setPicked(on ? picked.filter((c) => c !== d.code) : [...picked, d.code])}
                  className="size-4 accent-orange"
                />
                {d.name}
              </label>
            );
          })}
        </div>
        {fe.disciplineCodes && (
          <p role="alert" className="text-caption text-error-strong">
            {t(fe.disciplineCodes)}
          </p>
        )}
      </fieldset>

      {/* Step 4 — regional settings (M02-04) */}
      <fieldset hidden={step !== 3} className="animate-slide-in grid gap-4 sm:grid-cols-2">
        <legend className="mb-1 text-app text-muted-strong sm:col-span-2">{t('wizard.regionalHint')}</legend>
        <SelectField
          id="countryCode"
          name="countryCode"
          label={t('org.country')}
          value={regional.countryCode}
          onChange={(e) => onCountry(e.target.value)}
          error={fe.countryCode && t(fe.countryCode)}
        >
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="locale"
          name="locale"
          label={t('org.locale')}
          value={regional.locale}
          onChange={(e) => setRegional({ ...regional, locale: e.target.value })}
          error={fe.locale && t(fe.locale)}
        >
          {locales.map((l) => (
            <option key={l} value={l}>
              {new Intl.DisplayNames([l], { type: 'language' }).of(l) ?? l}
            </option>
          ))}
        </SelectField>
        <TextField
          id="timezone"
          name="timezone"
          list="timezones"
          label={t('org.timezone')}
          value={regional.timezone}
          onChange={(e) => setRegional({ ...regional, timezone: e.target.value })}
          error={fe.timezone && t(fe.timezone)}
        />
        <datalist id="timezones">
          {timezones.map((z) => (
            <option key={z} value={z} />
          ))}
        </datalist>
        <SelectField
          id="currencyCode"
          name="currencyCode"
          label={t('org.currency')}
          value={regional.currencyCode}
          onChange={(e) => setRegional({ ...regional, currencyCode: e.target.value })}
          error={fe.currencyCode && t(fe.currencyCode)}
        >
          {currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <p className="text-caption text-muted-strong sm:col-span-2">{t('wizard.nextStepInfo')}</p>
      </fieldset>

      <div className="flex flex-wrap justify-between gap-3">
        <Button type="button" variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          {t('wizard.back')}
        </Button>
        {step < 3 ? (
          // Distinct keys: React must not morph this button into the submit button mid-click.
          <Button key="next" type="button" onClick={() => validate(step) && setStep(step + 1)}>
            {t('wizard.next')}
          </Button>
        ) : (
          <Button key="submit" type="submit" loading={pending}>
            {t('wizard.submit')}
          </Button>
        )}
      </div>
    </form>
  );
}
