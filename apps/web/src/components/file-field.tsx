import { t } from '@sc/shared';

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv';

export function FileField({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-2 sm:col-span-full">
      <label htmlFor={id} className="text-app font-medium text-ink">
        {t('document.file')}
      </label>
      <input
        id={id}
        name="file"
        type="file"
        required
        accept={ACCEPT}
        className="min-h-11 rounded-xl border border-dashed border-line bg-surface p-3 text-app file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-navy-100 file:px-5 file:font-semibold file:text-navy-900"
      />
    </div>
  );
}
