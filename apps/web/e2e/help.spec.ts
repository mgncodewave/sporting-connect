import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

test('the Help button opens the help section of the current screen', async ({ page, request }, info) => {
  const base = await createClubAsAdmin(page, request, info.project.name);
  await page.goto(`${base}/finance`);
  await page.getByRole('link', { name: 'Aide sur cet écran' }).click();
  await expect(page).toHaveURL(new RegExp(`${base}/help#finance$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Aide' })).toBeVisible();
  await expect(page.locator('#finance').getByRole('heading', { name: 'Finances' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: 'Membres' }).click();
  await expect(page).toHaveURL(/#members$/);
});
