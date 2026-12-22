import type { IconName } from '@/components/dashboard/icons';

/** Modules shown on the showcase pages. `soon`: planned (V2), not available yet. */
export const SITE_MODULES: { key: string; icon: IconName; soon?: boolean }[] = [
  { key: 'members', icon: 'members' },
  { key: 'finances', icon: 'wallet' },
  { key: 'documents', icon: 'file' },
  { key: 'network', icon: 'link' },
  { key: 'legal', icon: 'scale' },
  { key: 'stats', icon: 'chart' },
  { key: 'competitions', icon: 'trophy', soon: true },
  { key: 'security', icon: 'lock' },
];
