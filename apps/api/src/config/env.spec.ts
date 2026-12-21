import { loadEnv } from './env.js';

describe('loadEnv', () => {
  it('parses a valid environment', () => {
    const env = loadEnv({ SUPABASE_URL: 'http://127.0.0.1:54321', CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });
  it('fails fast and names the variable without its value', () => {
    expect(() => loadEnv({ SUPABASE_URL: 'secret-not-a-url', CORS_ORIGINS: 'x' })).toThrow(/SUPABASE_URL/);
    expect(() => loadEnv({ SUPABASE_URL: 'secret-not-a-url', CORS_ORIGINS: 'x' })).not.toThrow(/secret-not-a-url/);
  });
});
