import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

const nb = (s: string | null) => (s ?? '').replace(/\s/g, ' ');

// S4 DoD — M06-01 account, M06-02 entry, M06-03 fee plan, M06-04 payment follow-up, M06-05 receipt.
test('collect a membership fee and issue its receipt', async ({ page, request }, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);

  await page.goto(`${org}/members/import`);
  const csv = 'Nom;Prénom\r\nNdong;Awa\r\nMba;Paul\r\n';
  await page
    .getByLabel('Fichier à importer')
    .setInputFiles({ name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Vérifier le fichier' }).click();
  await page.getByRole('button', { name: 'Importer les lignes valides' }).click();
  await expect(page.locator('dt', { hasText: 'Membres ajoutés' }).locator('+ dd')).toHaveText('2');

  const year = new Date().getFullYear();
  await page.goto(`${org}/teams`);
  await page.getByLabel('Saison', { exact: true }).fill(`${year}-${year + 1}`);
  await page.getByLabel('Début').fill(`${year}-01-01`);
  await page.getByLabel('Fin', { exact: true }).fill(`${year + 1}-06-30`);
  await page.getByRole('button', { name: 'Créer la saison' }).click();
  await page.getByRole('button', { name: 'Définir comme courante' }).click();
  await expect(page.getByText('Saison courante', { exact: true })).toBeVisible();

  // M06-01: account with an opening balance.
  await page.goto(`${org}/finance`);
  await expect(page.getByText("Créez d'abord un compte")).toBeVisible();
  await page.getByLabel('Nom du compte').fill('Caisse');
  await page.getByLabel(/Solde initial/).fill('50 000');
  await page.getByRole('button', { name: 'Ajouter le compte' }).click();
  await expect(page.getByText('Compte ajouté.')).toBeVisible();

  // M06-02: an expense, then its reversal.
  await page.goto(`${org}/finance/journal`);
  await page.getByLabel('Catégorie').selectOption({ label: 'Équipement' });
  await page.getByLabel(/Montant/).fill('15000');
  await page.getByLabel('Libellé').fill('Ballons');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Écriture enregistrée.')).toBeVisible();
  await page.getByRole('button', { name: 'Contre-passer' }).click();
  await expect(page.getByText('Contre-passée', { exact: true })).toBeVisible();

  // M06-03: fee plan and fee calls for all active members.
  await page.goto(`${org}/finance/fees`);
  await page.getByLabel('Nom', { exact: true }).fill('Cotisation annuelle');
  await page.getByLabel(/^Montant/).fill('25000');
  await page.getByRole('button', { name: 'Créer le plan' }).click();
  await expect(page.getByText('Plan créé.')).toBeVisible();
  await page.getByRole('button', { name: 'Générer les cotisations' }).click();
  await expect(page.getByText('2 cotisations générées')).toBeVisible();

  // M06-04 / M06-05: partial payment by mobile money, receipt, then the balance.
  await page.getByRole('link', { name: /Ndong Awa/ }).click();
  await page.waitForLoadState('networkidle'); // hydrated: the typed amount must replace the default one
  await page.getByLabel(/Montant/).fill('10000');
  await page.getByLabel('Moyen de paiement').selectOption({ label: 'Mobile Money' });
  await page.getByLabel('Référence de transaction').fill('AM-2026-0001');
  await page.getByRole('button', { name: 'Encaisser et générer le reçu' }).click();
  await expect(page.getByText('Paiement encaissé.')).toBeVisible();
  await expect(page.getByText('Partiel', { exact: true })).toBeVisible();

  const receipt = page.getByRole('link', { name: /Reçu R\d{4}-00001/ });
  const pdf = await page.request.get((await receipt.getAttribute('href'))!);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  const body = (await pdf.body()).toString('latin1');
  expect(body.startsWith('%PDF-1.4')).toBe(true);
  expect(body).toMatch(/R\d{4}-00001/);
  expect(body).toContain('Ndong Awa');

  await page.getByLabel(/Montant/).fill('15000');
  await page.getByLabel('Moyen de paiement').selectOption({ label: 'Espèces' });
  await page.getByRole('button', { name: 'Encaisser et générer le reçu' }).click();
  // Fully paid: the payment form disappears.
  await expect(page.getByRole('heading', { name: 'Encaisser un paiement' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Reçu R\d{4}-00002/ })).toBeVisible();

  // M06-07: overview.
  await page.goto(`${org}/finance`);
  await expect(page.locator('p', { hasText: 'Trésorerie totale' }).locator('+ p')).toHaveText(/75\s000\sFCFA/);
  const unpaid = await page.locator('p', { hasText: 'Cotisations à encaisser' }).locator('+ p').textContent();
  expect(nb(unpaid)).toMatch(/25 000 FCFA/);

  // Paul's fee is still to pay.
  await page.goto(`${org}/finance/fees?status=pending`);
  await expect(page.getByRole('link', { name: /Mba Paul/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ndong Awa/ })).toHaveCount(0);
});
