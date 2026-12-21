import type { SelectHTMLAttributes } from 'react';

/** Native select styled like TextField (pill input, 44 px touch target, labelled, error wired). */
export function SelectField({
  id,
  label,
  error,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { id: string; label: string; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-app font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        {...rest}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 rounded-full border border-line bg-surface px-5 text-body text-ink hover:border-line-strong"
      >
        {children}
      </select>
      {error && (
        <p id={`${id}-error`} className="text-caption text-error-strong">
          {error}
        </p>
      )}
    </div>
  );
}
