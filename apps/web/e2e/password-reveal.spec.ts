import { expect, test } from '@playwright/test';

test('password fields can be shown and hidden', async ({ page }) => {
  await page.goto('/signup');
  const field = page.getByLabel('Mot de passe');
  await field.fill('Sport2026Connect!');
  await expect(field).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Afficher' }).click();
  await expect(field).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Masquer' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Masquer' }).click();
  await expect(field).toHaveAttribute('type', 'password');
});
