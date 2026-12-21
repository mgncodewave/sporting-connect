import type { FeeStatus } from '@sc/shared';

/** Badge colors (token pairs checked for AA contrast in tokens.css). */
export const feeStatusClass: Record<FeeStatus, string> = {
  pending: 'bg-navy-100 text-navy-900',
  partial: 'bg-orange-100 text-orange-strong',
  overdue: 'bg-error-100 text-error-strong',
  paid: 'bg-success-100 text-success-strong',
  cancelled: 'bg-canvas text-muted-strong',
};
