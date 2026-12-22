import { CONSENT_PURPOSES, t, type ConsentPurpose } from '@sc/shared';
import { ActionForm } from '@/components/action-form';
import { setConsentAction } from '@/lib/stats/actions';

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** M11-04: one line per purpose, with its state and a grant / revoke button when allowed. */
export function ConsentList({
  memberId,
  organizationId = '',
  active,
  editable,
}: {
  memberId: string;
  organizationId?: string;
  /** Active consents: purpose → granted_at. */
  active: Partial<Record<ConsentPurpose, string>>;
  editable: boolean;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {CONSENT_PURPOSES.map((p) => {
        const since = active[p];
        return (
          <li key={p} className="rounded-xl border border-line p-4 text-app">
            <p className="font-semibold text-navy-900">{t(`consent.purpose.${p}`)}</p>
            <p className="text-caption text-muted-strong">{t(`consent.purposeHint.${p}`)}</p>
            <p className={`mt-2 font-semibold ${since ? 'text-success-strong' : 'text-muted-strong'}`}>
              {since ? t('consent.givenOn').replace('{date}', dmy(since)) : t('consent.notGiven')}
            </p>
            {editable && (
              <div className="mt-2">
                <ActionForm
                  action={setConsentAction}
                  fields={{ memberId, organizationId, purpose: p, grant: since ? 'false' : 'true' }}
                  label={since ? t('consent.revoke') : t('consent.give')}
                  variant={since ? 'ghost' : 'dark'}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
