import { expect, test } from '@playwright/test';

// Public showcase site: visitors browse it before signing in; nothing here needs an account.
test('a visitor browses the showcase pages and sends a contact message', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('organisation sportive');
  await expect(page.getByRole('link', { name: 'Inscription' })).toHaveAttribute('href', '/signup');

  const nav = page.getByRole('navigation', { name: 'Site Sporting Connect' }).first();
  await nav.getByRole('link', { name: 'Tarifs' }).click();
  await expect(page).toHaveURL(/\/tarifs$/);
  // Prices are not set yet: each plan says so instead of showing a made-up figure.
  await expect(page.getByText('Tarif à venir')).toHaveCount(4);

  await nav.getByRole('link', { name: 'Annuaire' }).click();
  await expect(page.getByRole('heading', { name: 'Annuaire des organisations sportives' })).toBeVisible();
  await page.getByLabel('Type').selectOption('federation');
  await page.getByRole('button', { name: 'Filtrer' }).click();
  await expect(page).toHaveURL(/type=federation/);

  await nav.getByRole('link', { name: 'Contact' }).click();
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByText('Votre message doit contenir au moins 10 caractères.')).toBeVisible();
  await page.getByLabel('Nom complet').fill('Awa Test');
  await page.getByLabel('Adresse e-mail').fill('awa.test@example.org');
  await page.getByLabel('Votre message').fill('Bonjour, nous souhaitons une démonstration pour notre ligue.');
  await page.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page.getByText('Merci ! Votre message a bien été envoyé.')).toBeVisible();
});

test('the app stays private while the showcase is indexable', async ({ page, request }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login/);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /app');
  await page.goto('/fonctionnalites');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^index, follow/);
});
