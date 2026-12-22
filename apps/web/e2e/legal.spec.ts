import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S7 — M09-01 library, M09-02 template, M09-03 checklist, M09-04 advice request, M09-06 disclaimer.
// Needs the demo pack (supabase/fixtures/legal_demo.sql), applied in CI before E2E.
test('read the legal pack, fill a template, follow the checklist and ask an expert', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const org = await createClubAsAdmin(page, request, info.project.name);

  await page.goto(`${org}/legal`);
  await expect(page.getByRole('note')).toContainText('ne remplacent pas le conseil personnalisé');
  await page.getByRole('link', { name: /Tenir une assemblée générale/ }).click();
  await expect(page.getByText('[À COMPLÉTER — à valider par un juriste]')).toBeVisible();

  // Template filled in the browser only.
  await page.goto(`${org}/legal/templates`);
  await page.getByRole('link', { name: /Procès-verbal/ }).click();
  await page.getByLabel('Président de séance').fill('Awa Test');
  const preview = page.getByRole('region', { name: 'Aperçu' });
  await expect(preview).toContainText('Président de séance : Awa Test');
  await expect(preview).toContainText('AS Test');
  await expect(preview).toContainText('Date : ________');

  // Checklist: due date then done; the yearly obligation comes back.
  await page.goto(`${org}/legal/compliance`);
  const item = page.getByRole('listitem').filter({ hasText: '[DÉMO] Assemblée générale annuelle' });
  await expect(item).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '[DÉMO] Déclaration' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await item.getByLabel(/^Échéance —/).fill(new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
  await item.getByRole('button', { name: "Fixer l'échéance" }).click();
  await expect(item.getByText('Enregistré.')).toBeVisible();
  await page.goto(`${org}/notifications`);
  await expect(page.getByText(/Échéance proche : \[DÉMO\] Assemblée générale annuelle/)).toBeVisible();
  await page.goto(`${org}/legal/compliance`);
  await page.waitForLoadState('networkidle');
  await page
    .getByRole('listitem')
    .filter({ hasText: '[DÉMO] Assemblée générale annuelle' })
    .getByRole('button', { name: 'Marquer comme fait' })
    .click();
  await expect(page.getByRole('heading', { name: 'Historique' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '[DÉMO] Assemblée générale annuelle' })).toHaveCount(2);

  // Advice request.
  await page.goto(`${org}/legal/requests`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Objet').fill('Contrat entraîneur');
  await page.getByLabel('Votre question').fill('Quelle durée pour un contrat saisonnier ?');
  await page.getByRole('button', { name: 'Envoyer la demande' }).click();
  await expect(page.getByText('Demande envoyée.')).toBeVisible();
  await page.getByRole('link', { name: /Contrat entraîneur/ }).click();
  await expect(page.getByText("En attente d'attribution")).toBeVisible();
  await page.getByRole('button', { name: 'Clôturer la demande' }).click();
  await expect(page.getByText('Clôturée')).toBeVisible();
});
