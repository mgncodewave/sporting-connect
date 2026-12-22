import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S8 DoD — M11-01 masked stats, M11-02 data quality, M11-04 written consent, M06-06 budget, M06-08 report.
test('stats mask small groups, consents are recorded, budget tracks actuals', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);

  // 6 women and 2 men: the women are counted, the men masked (< 5).
  await page.goto(`${org}/members/import`);
  const rows = [
    'Nom;Prénom;Sexe',
    ...[1, 2, 3, 4, 5, 6].map((i) => `Femme${i};Awa;F`),
    'Homme1;Paul;M',
    'Homme2;Jean;M',
  ];
  await page
    .getByLabel('Fichier à importer')
    .setInputFiles({ name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\r\n') + '\r\n') });
  await page.getByRole('button', { name: 'Vérifier le fichier' }).click();
  await page.getByRole('button', { name: 'Importer les lignes valides' }).click();
  await expect(page.locator('dt', { hasText: 'Membres ajoutés' }).locator('+ dd')).toHaveText('8');

  await page.goto(`${org}/stats`);
  const gender = page.getByRole('list', { name: 'Par genre' });
  await expect(gender.getByRole('listitem').filter({ hasText: 'Femme' })).toContainText('6');
  await expect(gender.getByRole('listitem').filter({ hasText: 'Homme' })).toContainText('< 5');

  // M11-02: imported records lack contact details.
  await page.getByRole('link', { name: /Améliorer les fiches/ }).click();
  await expect(page.getByRole('heading', { name: 'Qualité des données' })).toBeVisible();
  await expect(page.getByText(/Manque :.*téléphone/).first()).toBeVisible();

  // M11-04: written consent recorded by the club, then withdrawn.
  await page.getByRole('link', { name: /Homme1 Paul|Paul Homme1/ }).click();
  const consents = page.locator('li', { hasText: 'Statistiques anonymes' });
  await consents.getByRole('button', { name: 'Donner mon accord' }).click();
  await expect(consents.getByText(/Donné le/)).toBeVisible();
  await consents.getByRole('button', { name: 'Retirer' }).click();
  await expect(consents.getByText('Non donné')).toBeVisible();

  // M06-06: season budget, planned vs actual.
  const year = new Date().getFullYear();
  await page.goto(`${org}/teams`);
  await page.getByLabel('Saison', { exact: true }).fill(`${year}-${year + 1}`);
  await page.getByLabel('Début').fill(`${year}-01-01`);
  await page.getByLabel('Fin', { exact: true }).fill(`${year + 1}-06-30`);
  await page.getByRole('button', { name: 'Créer la saison' }).click();
  await page.getByRole('button', { name: 'Définir comme courante' }).click();
  await page.goto(`${org}/finance`);
  await page.getByLabel('Nom du compte').fill('Caisse');
  await page.getByRole('button', { name: 'Ajouter le compte' }).click();
  await expect(page.getByText('Compte ajouté.')).toBeVisible();
  await page.goto(`${org}/finance/journal`);
  await page.getByLabel('Catégorie').selectOption({ label: 'Équipement' });
  await page.getByLabel(/Montant/).fill('30000');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Écriture enregistrée.')).toBeVisible();

  await page.goto(`${org}/finance/budget`);
  await page.getByRole('button', { name: 'Créer le budget' }).click();
  await page.getByLabel('Catégorie').selectOption({ label: 'Équipement' });
  await page.getByLabel(/Prévu/).fill('50000');
  await page.getByRole('button', { name: 'Enregistrer la ligne' }).click();
  await expect(page.getByText('Ligne enregistrée.')).toBeVisible();
  const line = page.getByRole('row', { name: /Équipement/ });
  await expect(line).toContainText(/50\s000/);
  await expect(line).toContainText(/30\s000/);
  await expect(line).toContainText(/\+20\s000/);
  await page.getByRole('button', { name: 'Adopter le budget' }).click();
  await expect(page.getByText('Adopté', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer la ligne' })).toHaveCount(0);

  // M06-08: annual report and its Excel export.
  await page.goto(`${org}/finance/report`);
  await expect(page.getByRole('heading', { name: 'Rapport financier' })).toBeVisible();
  const xlsx = await page.request.get((await page.getByRole('link', { name: /Excel/ }).getAttribute('href'))!);
  expect(xlsx.status()).toBe(200);
  expect(xlsx.headers()['content-type']).toContain('spreadsheetml');
  expect((await xlsx.body()).subarray(0, 2).toString()).toBe('PK');
});
