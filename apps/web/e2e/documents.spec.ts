import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

const pdf = (label: string) => Buffer.from(`%PDF-1.4\n% ${label}\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n`);

// S5 DoD — M07-01/02/03 upload and folders, M07-04 versions, M07-05 secure sharing, M07-07 expiry alert.
test('upload, version, share securely and get an expiry alert', async ({ page, browser, request }, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);
  const inTenDays = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

  await page.goto(`${org}/documents`);
  await expect(page.getByText('Aucun document.')).toBeVisible();
  await page.getByLabel('Nom du dossier').fill('Assurances');
  await page.getByRole('button', { name: 'Créer le dossier' }).click();
  await expect(page.getByText('Dossier créé.')).toBeVisible();

  // The type is decided by content: an executable renamed .pdf is refused.
  await page.reload();
  await page.waitForLoadState('networkidle');
  const file = page.getByLabel(/^Fichier/);
  await file.setInputFiles({
    name: 'facture.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('MZ\x90\x00binary'),
  });
  await page.getByLabel('Titre', { exact: true }).fill('Faux PDF');
  await page.getByRole('button', { name: 'Déposer un document' }).click();
  await expect(page.getByText('contenu non conforme à son extension').first()).toBeVisible();

  await file.setInputFiles({ name: 'attestation.pdf', mimeType: 'application/pdf', buffer: pdf('v1') });
  await page.getByLabel('Titre', { exact: true }).fill('Attestation assurance');
  await page.getByRole('combobox', { name: 'Dossier', exact: true }).selectOption({ label: 'Assurances' });
  await page.getByLabel('Type de document').selectOption({ label: 'Assurance' });
  await page.getByLabel('Confidentialité').selectOption({ label: 'Restreint' });
  await page.getByLabel(/^Tags/).fill('assurance, 2026');
  await page.getByLabel("Date d'expiration").fill(inTenDays);
  await page.getByRole('button', { name: 'Déposer un document' }).click();
  await expect(page.getByText('Document déposé.')).toBeVisible();
  await expect(page.getByText('Expire bientôt', { exact: false })).toBeVisible();

  // M07-07: the manager is alerted in-app.
  await page.getByRole('link', { name: /Notifications/ }).click();
  await expect(page.getByText('Le document « Attestation assurance » expire le')).toBeVisible();

  // M07-04: a new version becomes current; both stay downloadable.
  await page.goto(`${org}/documents`);
  await page.getByRole('link', { name: /Attestation assurance/ }).click();
  await page.waitForLoadState('networkidle');
  await page
    .getByLabel(/^Fichier/)
    .setInputFiles({ name: 'attestation-v2.pdf', mimeType: 'application/pdf', buffer: pdf('v2') });
  await page.getByRole('button', { name: 'Déposer une nouvelle version' }).click();
  await expect(page.getByText('Nouvelle version déposée.')).toBeVisible();
  await expect(page.getByText('Version 2 · attestation-v2.pdf')).toBeVisible();
  // Not yet approved: blocked for everyone but managers, who can open it to check it.
  await expect(page.getByText('En attente de validation')).toHaveCount(2);
  const href = await page.getByRole('link', { name: 'Vérifier le fichier' }).first().getAttribute('href');
  const check = await page.request.get(href!);
  expect(check.status()).toBe(200);
  expect((await check.text()).startsWith('%PDF')).toBe(true);

  // M07-05: temporary link, opened without an account: nothing until the file is approved.
  await page.getByRole('button', { name: 'Créer un lien' }).click();
  const link = (await page.getByTestId('share-link').textContent())!.trim();
  const anonymous = await browser.newContext();
  const blocked = await anonymous.newPage();
  await blocked.goto(link);
  await expect(blocked.getByText('Ce lien est invalide, expiré ou révoqué.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Valider' }).first().click(); // version 2 is listed first
  await expect(page.getByText('En attente de validation')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Télécharger' })).toHaveCount(1);
  const shared = await anonymous.request.get(link);
  expect(shared.status()).toBe(200);
  expect(await shared.text()).toContain('% v2');

  await page.reload();
  await page.getByRole('button', { name: 'Révoquer' }).click();
  await expect(page.getByText('Aucun partage actif.')).toBeVisible(); // the revoked share leaves the list
  const anonPage = await anonymous.newPage();
  await anonPage.goto(link);
  await expect(anonPage.getByText('Ce lien est invalide, expiré ou révoqué.')).toBeVisible();
  await anonymous.close();
});
