import { defineConfig, devices } from '@playwright/test';

// Requires the local Supabase stack (`pnpm db:start`) — emails are read from Mailpit.
// E2E_BASE_URL: run the suite against another server (e.g. the Cloudflare preview on :8787).
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // Locally reuse the installed Chrome (no browser download); CI installs Chromium.
  // Functional tests run with reduced motion: decorative animations must not slow or flake the flows (perf is checked with Lighthouse).
  use: {
    baseURL,
    trace: 'off',
    channel: process.env.CI ? undefined : 'chrome',
    contextOptions: { reducedMotion: 'reduce' },
    // Consent already given (declined) so the banner never covers the flows; site-trust.spec tests the banner itself.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL).origin,
          localStorage: [{ name: 'sc-consent-v1', value: '{"analytics":false,"at":"2026-01-01T00:00:00.000Z"}' }],
        },
      ],
    },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.CI ? undefined : 'chrome' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.CI ? undefined : 'chrome' } },
  ],
  webServer: {
    command: process.env.CI ? 'pnpm build && pnpm start' : 'pnpm dev',
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
