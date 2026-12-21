import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { JwtVerifier } from './tokens.js';

/** Supabase Auth tokens: asymmetric keys from JWKS, issuer + audience + expiry checked. */
export function createJwtVerifier(supabaseUrl: string, keys?: JWTVerifyGetKey): JwtVerifier {
  const issuer = `${supabaseUrl.replace(/\/$/, '')}/auth/v1`;
  const jwks = keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
  return async (token) => {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],
    });
    return payload;
  };
}
