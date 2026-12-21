import type { JWTPayload } from 'jose';

export const JWT_VERIFIER = Symbol('JWT_VERIFIER');
export const IS_PUBLIC = 'isPublic';

/** Verifies a bearer token and returns its claims, or throws. */
export type JwtVerifier = (token: string) => Promise<JWTPayload>;

export interface AuthUser {
  id: string;
  role: string;
}
