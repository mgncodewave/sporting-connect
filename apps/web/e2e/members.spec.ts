import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S2 DoD — M03-01 list and export, M03-02 member form, M03-04 minors, M03-05 import of 100 rows with 7 errors.
test('add a member, import 100 rows (7 rejected with their line), export the list', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const orgPath = await createClubAsAdmin(page, request, info.project.name);

  await page.goto(`${orgPath}/members`);
  await expect(page.getByText('Aucun membre pour le moment.')).toBeVisible();

  // Member form: a minor needs a guardian with written consent.
  await page.getByRole('link', { name: 'Ajouter un membre' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Ndong');
  await page.getByLabel('Prénom', { exact: true }).fill('Léo');
  await page.getByLabel('Date de naissance').fill('2016-05-01');
  await page.getByRole('button', { name: 'Ajouter un membre' }).click();
  await expect(page.getByText('Un mineur doit avoir au moins un tuteur légal.')).toBeVisible();
  await page.getByLabel('Nom du tuteur').fill('Awa Ndong');
  await page.getByLabel(/^Lien/).fill('mère');
  await page.getByLabel('Téléphone du tuteur').fill('+241 06 00 00 01');
  await page.getByRole('button', { name: 'Ajouter un membre' }).click();
  await expect(page.getByText("Cochez l'accord écrit du tuteur pour enregistrer le mineur.")).toBeVisible();
  await page.getByLabel(/accord écrit/).check();
  await page.getByLabel('E-mail', { exact: true }).fill('leo.ndong@test.local');
  await page.getByRole('button', { name: 'Ajouter un membre' }).click();
  await expect(page.getByRole('heading', { name: 'Léo Ndong' })).toBeVisible();
  await expect(page.getByText('M00001')).toBeVisible();

  // Import: 93 valid rows and 7 errors (5 found by the file check, 2 by the database).
  const rows = Array.from(
    { length: 93 },
    (_, i) => `Mba${i};Paul${i};12/04/1990;+24106${String(i).padStart(6, '0')};paul${i}@test.local`,
  );
  rows.splice(10, 0, ';SansNom;;;');
  rows.splice(20, 0, 'Obiang;Date;31/02/2000;;');
  rows.splice(30, 0, 'Ella;Tel;;0600;');
  rows.splice(40, 0, 'Mba0;Doublon;;;paul0@test.local');
  rows.splice(50, 0, 'Nze;Mail;;;pas-un-email');
  rows.splice(60, 0, 'Ndong;Existant;;;leo.ndong@test.local');
  rows.splice(70, 0, `Ondo;Mineur;01/01/${new Date().getFullYear() - 9};;`);
  const csv = ['Nom;Prénom;Date de naissance;Téléphone;E-mail', ...rows].join('\r\n');

  await page.goto(`${orgPath}/members/import`);
  await page
    .getByLabel('Fichier à importer')
    .setInputFiles({ name: 'membres.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Vérifier le fichier' }).click();
  const stat = (label: string) => page.locator('dt', { hasText: label }).locator('+ dd');
  await expect(stat('Lignes lues')).toHaveText('100');
  await expect(stat('Lignes valides')).toHaveText('95');
  await expect(stat('Lignes en erreur')).toHaveText('5');

  await page.getByRole('button', { name: 'Importer les lignes valides' }).click();
  await expect(stat('Membres ajoutés')).toHaveText('93');
  await expect(stat('Lignes en erreur')).toHaveText('7');
  const report = page.locator('tbody tr');
  await expect(report).toHaveCount(7);
  await expect(report.filter({ hasText: 'Ce membre existe déjà' })).toHaveCount(1);
  await expect(report.filter({ hasText: 'Un mineur doit avoir au moins un tuteur légal.' })).toHaveCount(1);
  await expect(report.first().locator('td').first()).toHaveText('12');

  // List, search and export.
  await page.goto(`${orgPath}/members?q=Paul42`);
  await expect(page.getByRole('link', { name: 'Mba42 Paul42' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.goto(`${orgPath}/members`);
  await expect(page.getByText('94', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Exporter CSV' }).click();
  const file = await (await download).path();
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(file, 'utf8');
  expect(text.trim().split('\r\n')).toHaveLength(95); // header + 94 members
});
