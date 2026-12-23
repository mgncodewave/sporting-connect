'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { cx } from './cx';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Password fields only: labels of the show/hide button (lets people check what they typed). */
  reveal?: { show: string; hide: string };
}

export function TextField({ id, label, hint, error, className, reveal, type, ...rest }: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  const canReveal = type === 'password' && reveal;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-app font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...rest}
          type={canReveal && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(
            'min-h-11 w-full rounded-full border bg-surface px-5 text-body text-ink placeholder:text-muted',
            canReveal && 'pr-24',
            error ? 'border-error' : 'border-line hover:border-line-strong',
          )}
        />
        {canReveal && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-controls={id}
            aria-pressed={visible}
            className="absolute inset-y-0 right-1 my-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-caption font-semibold text-navy-900 hover:bg-navy-100"
          >
            {visible ? reveal.hide : reveal.show}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-caption text-error-strong">
          {error}
        </p>
      )}
    </div>
  );
}
