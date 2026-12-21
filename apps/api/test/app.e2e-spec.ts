import type { INestApplication } from '@nestjs/common';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { createJwtVerifier } from '../src/auth/jwt-verifier.js';
import { createApp } from '../src/bootstrap.js';
import { loadEnv } from '../src/config/env.js';

const SUPABASE_URL = 'http://supabase.test';
const ISSUER = `${SUPABASE_URL}/auth/v1`;

let app: INestApplication;
let key: CryptoKey; // trusted signing key (its public half is in the JWKS)
let otherKey: CryptoKey; // attacker key, not in the JWKS

const sign = (
  k: CryptoKey,
  claims: Record<string, unknown> = {},
  opts: { iss?: string; aud?: string; exp?: string } = {},
) =>
  new SignJWT({ role: 'authenticated', ...claims })
    .setProtectedHeader({ alg: 'ES256', kid: 'test' })
    .setSubject('11111111-1111-1111-1111-111111111111')
    .setIssuer(opts.iss ?? ISSUER)
    .setAudience(opts.aud ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '5m')
    .sign(k);

beforeAll(async () => {
  const trusted = await generateKeyPair('ES256');
  key = trusted.privateKey;
  otherKey = (await generateKeyPair('ES256')).privateKey;
  const pub = { ...(await exportJWK(trusted.publicKey)), kid: 'test', alg: 'ES256' };
  const env = loadEnv({ NODE_ENV: 'test', SUPABASE_URL, CORS_ORIGINS: 'http://localhost:3000' });
  app = await createApp(env, createJwtVerifier(SUPABASE_URL, createLocalJWKSet({ keys: [pub] })));
  await app.init();
});

afterAll(async () => {
  await app?.close();
});

describe('API security baseline (S0)', () => {
  it('GET /v1/health is public and sends security headers', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health').expect(200, { status: 'ok' });
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('routes are protected by default (401 without token)', async () => {
    await request(app.getHttpServer()).get('/v1/me').expect(401);
  });

  it.each([
    ['foreign key', () => sign(otherKey)],
    ['wrong audience', () => sign(key, {}, { aud: 'anon' })],
    ['wrong issuer', () => sign(key, {}, { iss: 'http://evil.test/auth/v1' })],
    ['expired', () => sign(key, {}, { exp: '-1m' })],
  ])('rejects a token with %s', async (_, make) => {
    await request(app.getHttpServer())
      .get('/v1/me')
      .set('Authorization', `Bearer ${await make()}`)
      .expect(401);
  });

  it('accepts a valid Supabase token', async () => {
    await request(app.getHttpServer())
      .get('/v1/me')
      .set('Authorization', `Bearer ${await sign(key)}`)
      .expect(200, { userId: '11111111-1111-1111-1111-111111111111' });
  });

  it('CORS only allows listed origins', async () => {
    const ok = await request(app.getHttpServer())
      .options('/v1/me')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'GET');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const ko = await request(app.getHttpServer())
      .options('/v1/me')
      .set('Origin', 'https://evil.test')
      .set('Access-Control-Request-Method', 'GET');
    expect(ko.headers['access-control-allow-origin']).toBeUndefined();
  });
});
