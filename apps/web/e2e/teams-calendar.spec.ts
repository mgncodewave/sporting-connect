import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S3 DoD — M04-01 season, M04-02/03 team and roster, M04-04 weekly sessions, M04-05 convocation, M04-06 attendance sheet.
test('season, team, weekly training, convocation and attendance sheet', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);

  // Three members through the import (fast path, already covered by the S2 test).
  await page.goto(`${org}/members/import`);
  const csv = 'Nom;Prénom\r\nNdong;Awa\r\nMba;Paul\r\nObiang;Zoé\r\n';
  await page
    .getByLabel('Fichier à importer')
    .setInputFiles({ name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Vérifier le fichier' }).click();
  await page.getByRole('button', { name: 'Importer les lignes valides' }).click();
  await expect(page.locator('dt', { hasText: 'Membres ajoutés' }).locator('+ dd')).toHaveText('3');

  // M04-01: season, made current.
  const year = new Date().getFullYear();
  await page.goto(`${org}/teams`);
  await expect(page.getByText("Créez d'abord une saison")).toBeVisible();
  await page.getByLabel('Saison', { exact: true }).fill(`${year}-${year + 1}`);
  await page.getByLabel('Début').fill(`${year}-01-01`);
  await page.getByLabel('Fin', { exact: true }).fill(`${year + 1}-06-30`);
  await page.getByRole('button', { name: 'Créer la saison' }).click();
  await expect(page.getByText('Saison créée.')).toBeVisible();
  await page.getByRole('button', { name: 'Définir comme courante' }).click();
  await expect(page.getByText('Saison courante', { exact: true })).toBeVisible();

  // M04-02 / M04-03: team and roster.
  await page.getByLabel("Nom de l'équipe").fill('U17 A');
  await page.getByLabel('Catégorie').fill('U17');
  await page.getByRole('button', { name: "Créer l'équipe" }).click();
  await expect(page.getByRole('heading', { name: 'U17 A' })).toBeVisible();
  for (const [name, jersey] of [
    ['Mba Paul', '7'],
    ['Ndong Awa', '10'],
    ['Obiang Zoé', '9'],
  ] as const) {
    await page.getByLabel('Membre', { exact: true }).selectOption({ label: name });
    await page.getByLabel('N° maillot').fill(jersey);
    await page.getByRole('button', { name: "Ajouter à l'équipe" }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Effectif (3)' })).toBeVisible();

  // M04-04: weekly training on Tuesday and Thursday for three weeks.
  await page.goto(`${org}/calendar/new`);
  await page.getByLabel('Titre').fill('Entraînement U17');
  await page.getByLabel('Équipe', { exact: true }).selectOption({ label: 'U17 A' });
  await page.getByLabel('Ou nouveau lieu').fill('Stade municipal');
  const start = new Date(Date.UTC(year, 5, 1)); // 1 June
  await page.getByLabel('Date', { exact: true }).fill(start.toISOString().slice(0, 10));
  await page.getByText('Mar', { exact: true }).click();
  await page.getByText('Jeu', { exact: true }).click();
  await page.getByLabel('Jusqu’au').or(page.getByLabel("Jusqu'au")).fill(`${year}-06-21`);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL(new RegExp(`calendar\\?month=${year}-06$`));
  const sessions = page.getByRole('link', { name: /Entraînement U17/ }).filter({ visible: true });
  await expect(sessions).toHaveCount(6);

  // M04-05 / M04-06: convocation, answers and attendance on the first session.
  await sessions.first().click();
  await expect(page.getByText('Stade municipal')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Partager sur WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\?text=/,
  );
  await page.getByRole('button', { name: "Convoquer l'équipe" }).click();
  await expect(page.getByText('Effectif convoqué.')).toBeVisible();
  await page.getByLabel('Réponse : Mba Paul').selectOption('yes');
  await page.getByLabel('Réponse : Obiang Zoé').selectOption('no');
  await page.getByLabel('Présent : Mba Paul').check();
  await page.getByLabel('Présent : Ndong Awa').check();
  await page.getByRole('button', { name: 'Enregistrer la feuille' }).click();
  await expect(page.getByText('Feuille de présence enregistrée.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('2 présents sur 3')).toBeVisible();
  await expect(page.getByLabel('Réponse : Obiang Zoé')).toHaveValue('no');
});
