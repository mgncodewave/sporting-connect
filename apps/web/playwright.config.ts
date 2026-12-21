import { defineConfig, devices } from '@playwright/test';

// Requires the local Supabase stack (`pnpm db:start`) — emails are read from Mailpit.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  // Locally reuse the installed Chrome (no browser download); CI installs Chromium.
  use: { baseURL: 'http://localhost:3000', trace: 'off', channel: process.env.CI ? undefined : 'chrome' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.CI ? undefined : 'chrome' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.CI ? undefined : 'chrome' } },
  ],
  webServer: {
    command: process.env.CI ? 'pnpm build && pnpm start' : 'pnpm dev',
    url: 'http://localhost:3000/login',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
