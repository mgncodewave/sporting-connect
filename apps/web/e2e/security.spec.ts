import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// Security regression suite (prompt 11, phase 6): headers, exposed files, CSP, XSS, admin separation, IDOR.
const HEADERS: [string, RegExp][] = [
  ['strict-transport-security', /max-age=63072000; includeSubDomains/],
  ['x-content-type-options', /^nosniff$/],
  ['x-frame-options', /^DENY$/],
  ['referrer-policy', /^strict-origin-when-cross-origin$/],
  ['permissions-policy', /camera=\(\)/],
  ['cross-origin-opener-policy', /^same-origin$/],
  ['cross-origin-resource-policy', /^same-origin$/],
  ['content-security-policy', /script-src 'self' 'nonce-[^']+' 'strict-dynamic'.*frame-ancestors 'none'/],
];

test('SEC-01 security headers on public, auth and app pages; no server banner', async ({ request }) => {
  for (const path of ['/', '/tarifs', '/login', '/app']) {
    const res = await request.get(path, { maxRedirects: 0 });
    const h = res.headers();
    for (const [name, value] of HEADERS) expect(h[name], `${name} on ${path}`).toMatch(value);
    expect(h['x-powered-by'], `x-powered-by on ${path}`).toBeUndefined();
    const scriptSrc = h['content-security-policy']!.split(';').find((d) => d.trim().startsWith('script-src'))!;
    expect(scriptSrc, `script-src on ${path}`).not.toContain('unsafe-inline');
  }
});

test('SEC-02 sensitive files and folders are not served', async ({ request }) => {
  for (const path of ['/.env', '/.env.local', '/.git/config', '/package.json', '/next.config.ts', '/api-docs']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test('SEC-03 the CSP blocks an injected inline script', async ({ page }) => {
  await page.goto('/contact');
  // Markup injected as HTML (what an XSS would do): its inline event handler must not run.
  await page.evaluate(() =>
    document.body.insertAdjacentHTML('beforeend', '<img src="/missing.png" onerror="window.__pwned = true">'),
  );
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned)).toBeUndefined();
});

test('SEC-04 XSS payloads are shown as text; admin back-office and other orgs stay out of reach', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const orgPath = await createClubAsAdmin(page, request, info.project.name);
  const payload = '<img src=x onerror="window.__xss=1">';

  await page.goto(`${orgPath}/members/new`);
  await page.getByLabel('Nom', { exact: true }).fill(payload);
  await page.getByLabel('Prénom', { exact: true }).fill('Test');
  await page.getByRole('button', { name: 'Ajouter un membre' }).click();
  await expect(page.getByRole('heading', { name: `Test ${payload}` })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // An organization administrator is not a platform administrator: the back-office does not exist for them.
  // (Streamed pages keep HTTP 200 once rendering has started: the not-found screen is what is checked.)
  for (const path of ['/app/admin', '/app/admin/contact']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Administration de la plateforme' })).toHaveCount(0);
    await expect(page.getByText('Messages de contact')).toHaveCount(0);
  }

  // IDOR: an organization the user is not a member of is never served, nor its exports.
  await page.goto('/app/00000000-0000-4000-8000-000000000000/members');
  await expect(page.getByRole('link', { name: 'Ajouter un membre' })).toHaveCount(0);
  const csv = await page.request.get('/app/00000000-0000-4000-8000-000000000000/members/export');
  expect(csv.status()).not.toBe(200);
});
