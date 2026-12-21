import type { CookieOptions } from '@supabase/ssr';

/** Session cookies are only ever read server-side: HttpOnly, Secure in prod, SameSite=Lax. */
export const authCookieOptions = (isProd: boolean): CookieOptions => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
  path: '/',
});
