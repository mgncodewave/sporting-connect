import { expect, test } from '@playwright/test';
import { createClubAsAdmin, grantPlatformAdmin, PASSWORD, uniqueEmail } from './helpers';

// Prompt 11 §3.1 — platform administrator (generated @test.local account, local stack only): back-office access with 2FA,
// contact messages handled, and no access without the second factor.
test('a platform admin with 2FA uses the back-office; without 2FA the back-office stays closed', async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(120_000);
  const marker = `[TEST] message ${info.project.name} ${Date.now()}`;

  // A visitor sends a contact message.
  const visitor = await browser.newPage();
  await visitor.goto('/contact');
  await visitor.getByLabel('Nom complet').fill('Visiteur Test');
  await visitor.getByLabel('Adresse e-mail').fill('visiteur@test.local');
  await visitor.getByLabel('Votre message').fill(marker);
  await visitor.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(visitor.getByText('Merci ! Votre message a bien été envoyé.')).toBeVisible();
  await visitor.close();

  const email = uniqueEmail('platform', info.project.name);
  await createClubAsAdmin(page, request, info.project.name, email);
  grantPlatformAdmin(email);

  await page.goto('/app/admin');
  await expect(page.getByRole('heading', { name: 'Administration de la plateforme' })).toBeVisible();
  await page.getByRole('link', { name: 'Messages de contact' }).click();
  const card = page.locator('li, article').filter({ hasText: marker });
  await card.getByRole('button', { name: 'Marquer comme traité' }).click();
  await expect(page.locator('li, article').filter({ hasText: marker }).getByText('Traité')).toBeVisible();

  // Same account, password only (aal1): the back-office never opens.
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto('/login');
  await p2.getByLabel('Adresse e-mail').fill(email);
  await p2.getByLabel('Mot de passe').fill(PASSWORD);
  await p2.getByRole('button', { name: 'Se connecter' }).click();
  await p2.waitForURL(/\/mfa|\/app/);
  await p2.goto('/app/admin');
  await expect(p2.getByRole('heading', { name: 'Administration de la plateforme' })).toHaveCount(0);
  await ctx.close();
});
