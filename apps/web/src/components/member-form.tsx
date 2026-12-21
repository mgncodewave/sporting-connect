'use client';

import { useActionState } from 'react';
import { GENDERS, MEMBER_STATUSES, MEMBER_TYPES, t } from '@sc/shared';
import { Alert, Button, TextField } from '@sc/ui';
import { keepValues } from '@/components/keep-values';
import { SelectField } from '@/components/select-field';
import { createMemberAction, updateMemberAction } from '@/lib/members/actions';
import type { FormState } from '@/lib/forms';

export interface MemberValues {
  id: string;
  first_name: string;
  last_name: string;
  gender: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  member_type: string;
  status: string;
  joined_on: string;
}

/** M03-01 / M03-02 member form. Without `member`: creation, with the legal guardian block (M03-04). */
export function MemberForm({
  orgId,
  member,
  editable = true,
}: {
  orgId: string;
  member?: MemberValues;
  editable?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    member ? updateMemberAction : createMemberAction,
    {},
  );
  const fe = state.fieldErrors ?? {};
  const f = (k: string) => fe[k] && t(fe[k]);
  return (
    <form onSubmit={keepValues(action)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="organizationId" value={orgId} />
      {member && <input type="hidden" name="memberId" value={member.id} />}
      <fieldset disabled={!editable} className="contents">
        <TextField
          id="m-last"
          name="lastName"
          required
          autoComplete="off"
          label={t('member.lastName')}
          defaultValue={member?.last_name}
          error={f('lastName')}
        />
        <TextField
          id="m-first"
          name="firstName"
          required
          autoComplete="off"
          label={t('member.firstName')}
          defaultValue={member?.first_name}
          error={f('firstName')}
        />
        <SelectField
          id="m-gender"
          name="gender"
          label={t('member.gender')}
          defaultValue={member?.gender ?? ''}
          error={f('gender')}
        >
          <option value="">{t('gender.none')}</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {t(`gender.${g}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          id="m-birth"
          name="birthDate"
          type="date"
          label={t('member.birthDate')}
          defaultValue={member?.birth_date ?? ''}
          error={f('birthDate')}
        />
        <TextField
          id="m-phone"
          name="phone"
          type="tel"
          autoComplete="off"
          placeholder="+…"
          label={t('member.phone')}
          hint={t('phone.invalid')}
          defaultValue={member?.phone ?? ''}
          error={f('phone')}
        />
        <TextField
          id="m-email"
          name="email"
          type="email"
          autoComplete="off"
          label={t('member.email')}
          defaultValue={member?.email ?? ''}
          error={f('email')}
        />
        <TextField
          id="m-address"
          name="address"
          autoComplete="off"
          label={t('member.address')}
          defaultValue={member?.address ?? ''}
          error={f('address')}
          className="sm:col-span-2"
        />
        <SelectField
          id="m-type"
          name="memberType"
          label={t('member.type')}
          defaultValue={member?.member_type ?? 'player'}
        >
          {MEMBER_TYPES.map((m) => (
            <option key={m} value={m}>
              {t(`memberType.${m}`)}
            </option>
          ))}
        </SelectField>
        <SelectField id="m-status" name="status" label={t('member.status')} defaultValue={member?.status ?? 'active'}>
          {MEMBER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`memberStatus.${s}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          id="m-joined"
          name="joinedOn"
          type="date"
          label={t('member.joinedOn')}
          defaultValue={member?.joined_on ?? ''}
          error={f('joinedOn')}
        />

        {!member && (
          <fieldset className="grid gap-4 rounded-xl border border-line p-5 sm:col-span-2 sm:grid-cols-2">
            <legend className="px-2 font-heading text-body font-bold text-navy-900">{t('member.guardianTitle')}</legend>
            <TextField
              id="g-name"
              name="guardianName"
              autoComplete="off"
              label={t('member.guardianName')}
              error={f('guardianName')}
            />
            <TextField
              id="g-rel"
              name="guardianRelationship"
              autoComplete="off"
              label={t('member.guardianRelationship')}
              error={f('guardianRelationship')}
            />
            <TextField
              id="g-phone"
              name="guardianPhone"
              type="tel"
              autoComplete="off"
              placeholder="+…"
              label={t('member.guardianPhone')}
              error={f('guardianPhone')}
            />
            <TextField
              id="g-email"
              name="guardianEmail"
              type="email"
              autoComplete="off"
              label={t('member.guardianEmail')}
              error={f('guardianEmail')}
            />
            <label className="flex min-h-11 items-start gap-3 text-app text-ink sm:col-span-2">
              <input type="checkbox" name="guardianConsent" className="mt-1 size-5 accent-navy-900" />
              {t('member.guardianConsent')}
            </label>
            {f('guardianConsent') && (
              <p role="alert" className="text-caption text-error-strong sm:col-span-2">
                {f('guardianConsent')}
              </p>
            )}
          </fieldset>
        )}

        {state.error && (
          <div className="sm:col-span-2">
            <Alert tone="error">{t(state.error)}</Alert>
          </div>
        )}
        {state.success && (
          <div className="sm:col-span-2">
            <Alert tone="success">{t(state.success)}</Alert>
          </div>
        )}
        {editable && (
          <div className="sm:col-span-2">
            <Button type="submit" loading={pending}>
              {member ? t('member.save') : t('members.add')}
            </Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
