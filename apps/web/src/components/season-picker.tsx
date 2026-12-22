import { t } from '@sc/shared';
import { SelectField } from '@/components/select-field';
import type { SeasonRow } from '@/lib/finances/periods';

/** GET form: changes ?season= without JavaScript. */
export function SeasonPicker({ seasons, current }: { seasons: SeasonRow[]; current: string }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-2 print:hidden">
      <SelectField id="season" name="season" label={t('season.label')} defaultValue={current}>
        {seasons.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </SelectField>
      <button
        type="submit"
        className="min-h-11 rounded-full border border-line bg-surface px-5 text-app font-semibold text-navy-900 hover:bg-canvas"
      >
        {t('season.show')}
      </button>
    </form>
  );
}
