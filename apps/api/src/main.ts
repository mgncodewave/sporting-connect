import { existsSync } from 'node:fs';
import { createJwtVerifier } from './auth/jwt-verifier.js';
import { createApp } from './bootstrap.js';
import { loadEnv } from './config/env.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = loadEnv();
const app = await createApp(env, createJwtVerifier(env.SUPABASE_URL));
await app.listen(env.PORT);
