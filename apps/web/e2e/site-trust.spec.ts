import { expect, test } from '@playwright/test';

// Public-site trust features: legal pages, consent banner, sitemap, robots, 404, social previews, no broken links.
test.describe('without a stored consent', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the banner offers accept, decline and customize; the choice persists and can be changed', async ({ page }) => {
    await page.goto('/');
    const banner = page.getByRole('region', { name: 'Vos choix de confidentialité' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('button', { name: 'Accepter' })).toBeVisible();
    await banner.getByRole('button', { name: 'Personnaliser' }).click();
    await expect(banner.getByLabel("Mesure d'audience anonyme")).not.toBeChecked();
    await banner.getByRole('button', { name: 'Enregistrer mes choix' }).click();
    await expect(banner).toBeHidden();

    await page.goto('/tarifs');
    await expect(page.getByRole('region', { name: 'Vos choix de confidentialité' })).toBeHidden();
    await page.getByRole('button', { name: 'Gérer les cookies' }).click();
    await expect(page.getByRole('region', { name: 'Vos choix de confidentialité' })).toBeVisible();
  });
});

test('legal pages, signup notice, sitemap, robots, 404 and social metadata', async ({ page, request }) => {
  await page.goto('/');
  for (const [link, heading] of [
    ['Mentions légales', 'Mentions légales'],
    ['Confidentialité', 'Politique de confidentialité'],
    ['CGU', "Conditions générales d'utilisation"],
  ]) {
    await page.getByRole('contentinfo').getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }

  await page.goto('/signup');
  await expect(page.getByRole('link', { name: "conditions générales d'utilisation" })).toHaveAttribute('href', '/cgu');

  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/tarifs', '/mentions-legales', '/confidentialite', '/cgu']) expect(sitemap).toContain(path);
  expect(sitemap).not.toContain('/app');
  expect(await (await request.get('/robots.txt')).text()).toMatch(/Sitemap: .*\/sitemap\.xml/);

  const missing = await page.goto('/cette-page-nexiste-pas');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();

  await page.goto('/tarifs');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/tarifs$/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/brand\/og-image\.png$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
});

test('no broken internal link on the public pages', async ({ page, request }) => {
  const seen = new Set<string>();
  const queue = ['/'];
  while (queue.length) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    const hrefs = await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')!));
    for (const href of hrefs) {
      const clean = href.split('#')[0]!.split('?')[0]!;
      if (/^\/(app|mfa|invite|share|api)(\/|$)/.test(clean)) {
        expect((await request.get(clean, { maxRedirects: 0 })).status(), clean).toBeLessThan(400);
      } else if (!seen.has(clean)) queue.push(clean);
    }
  }
  expect(seen.size).toBeGreaterThanOrEqual(10);
});
