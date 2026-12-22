import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S9 DoD — M12 subscription page, back-office closed to non platform admins, offline reading (PWA).
test('subscription page, closed back-office and offline members list', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);

  await page.getByRole('link', { name: /Abonnement/ }).click();
  await expect(page.getByRole('heading', { name: 'Abonnement' })).toBeVisible();
  await expect(page.getByText('Votre formule')).toBeVisible();
  await expect(page.getByText(/Membres actifs/)).toBeVisible();

  await page.goto('/app/admin');
  await expect(page.getByRole('heading', { name: 'This page could not be found.' })).toBeVisible();

  // Offline: the members list opened once stays readable without network.
  await page.goto(`${org}/members`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker, which keeps a copy
  await expect(page.getByRole('heading', { name: 'Membres' })).toBeVisible();
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Membres' })).toBeVisible();
  await expect(page.getByText(/Hors ligne/)).toBeVisible();
  await page.context().setOffline(false);
});
