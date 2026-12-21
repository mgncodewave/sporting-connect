/** Permission catalog. Must stay aligned with private.permission_catalog() in the S1 migration. */
export const PERMISSIONS = [
  'organization.read',
  'organization.write',
  'roles.read',
  'roles.write',
  'members.read',
  'members.write',
  'teams.read',
  'teams.write',
  'finance.read',
  'finance.write',
  'documents.read',
  'documents.write',
  'network.read',
  'network.write',
  'legal.read',
  'legal.write',
  'stats.read',
  'audit.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Roles holding these permissions administer the organization: 2FA (aal2) is mandatory for them. */
export const ADMIN_PERMISSIONS: readonly Permission[] = ['roles.write', 'organization.write'];
