import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { env, isProd } from '@/env';
import { authCookieOptions } from '@/lib/supabase/cookies';

const PROTECTED_PREFIXES = ['/app', '/mfa', '/invite/'];
const AUTH_PAGES = ['/login', '/signup', '/verify', '/forgot-password', '/reset-password'];

function buildCsp(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    isDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self'${env.CF_ANALYTICS_TOKEN ? ' https://cloudflareinsights.com' : ''}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

/** Per request: CSP nonce, Supabase session refresh (JWT verified via getClaims) and route protection. */
export async function proxy(request: NextRequest) {
  const isDev = env.NODE_ENV === 'development';
  // HTTP -> HTTPS (D-02): the hosting edge does not force it on its default domain. Local servers stay on HTTP.
  const { protocol, hostname } = request.nextUrl;
  if (isProd && protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    const secure = request.nextUrl.clone();
    secure.protocol = 'https:';
    return NextResponse.redirect(secure, 308);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp(nonce, isDev);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  requestHeaders.set('x-pathname', request.nextUrl.pathname);

  let response = NextResponse.next({ request: { headers: requestHeaders } });

  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: authCookieOptions(isProd),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request: { headers: requestHeaders } });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims() validates the JWT signature (JWKS) — never trust getSession() server-side.
  const { data } = await supabase.auth.getClaims();
  const isAuthed = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  let redirectTo: string | null = null;
  if (!isAuthed && PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    // Same-site path only; validated again by safeNextPath before any redirect.
    redirectTo = pathname === '/app' ? '/login' : `/login?next=${encodeURIComponent(pathname)}`;
  }
  if (isAuthed && AUTH_PAGES.includes(pathname)) redirectTo = '/app';

  if (redirectTo) {
    const redirect = NextResponse.redirect(new URL(redirectTo, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response = redirect;
  }
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|icons/|brand/|robots.txt|manifest.webmanifest|sw.js).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
