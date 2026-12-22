import { expect, test } from '@playwright/test';
import { createClubAsAdmin } from './helpers';

// S6 DoD — M08-01 directory, M08-02 profile, M08-03 connection and messaging, M08-04 announcements.
test('connect two organizations, exchange messages and share an announcement', async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(180_000);
  const city = `Mouila${Date.now()}`;
  const inTenDays = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

  // Club A opens its profile to the network.
  const orgA = await createClubAsAdmin(page, request, info.project.name);
  await page.goto(`${orgA}/network/profile`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Visibilité de notre organisation').selectOption('network');
  await page.getByLabel('Ville').fill(city);
  await page.getByLabel(/^Présentation/).fill('Club formateur, catégories U13 à U17.');
  await page.getByRole('button', { name: 'Enregistrer le profil' }).click();
  await expect(page.getByText('Profil enregistré.')).toBeVisible();

  // Club B finds it in the directory and asks for a connection.
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  const orgB = await createClubAsAdmin(pageB, contextB.request, info.project.name);
  await pageB.goto(`${orgB}/network?city=${city}`);
  await pageB.getByRole('link', { name: /AS Test/ }).click();
  await expect(pageB.getByText('Club formateur, catégories U13 à U17.')).toBeVisible();
  await pageB.waitForLoadState('networkidle');
  await pageB.getByLabel(/^Message/).fill('Match amical samedi ?');
  await pageB.getByRole('button', { name: 'Demander une mise en relation' }).click();
  await expect(pageB.getByText('Demande envoyée').first()).toBeVisible();

  // Club A is notified, accepts and writes first.
  await page.goto(`${orgA}/notifications`);
  await expect(page.getByText('demande une mise en relation')).toBeVisible();
  await page.goto(`${orgA}/network`);
  await expect(page.getByText('« Match amical samedi ? »')).toBeVisible();
  await page.getByRole('button', { name: 'Accepter' }).click();
  await page.getByRole('link', { name: 'Ouvrir la conversation' }).click();
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Votre message').fill('Avec plaisir, 9 h au stade.');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await expect(page.getByRole('list', { name: 'Conversation' }).getByText('Avec plaisir, 9 h au stade.')).toBeVisible();

  // Club B reads it.
  await pageB.goto(`${orgB}/network`);
  await pageB.getByRole('link', { name: 'Ouvrir la conversation' }).click();
  await expect(pageB.getByText('Avec plaisir, 9 h au stade.')).toBeVisible();

  // M08-04: A posts an announcement, B sees it and reports it: it disappears pending moderation.
  await page.goto(`${orgA}/network/posts`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Titre').fill(`Tournoi U15 ${city}`);
  await page.getByLabel('Texte').fill('Deux places libres, inscriptions avant vendredi.');
  await page.getByLabel('Visible jusqu’au').fill(inTenDays);
  await page.getByRole('button', { name: 'Publier' }).click();
  await expect(page.getByText('Annonce publiée.')).toBeVisible();

  await pageB.goto(`${orgB}/network/posts`);
  const post = pageB.getByRole('listitem').filter({ hasText: `Tournoi U15 ${city}` });
  await expect(post).toBeVisible();
  await post.getByText('Signaler').first().click();
  await post.getByLabel('Motif du signalement').fill('Annonce en double');
  await post.getByRole('button', { name: 'Signaler' }).click();
  await expect(pageB.getByText(`Tournoi U15 ${city}`)).toHaveCount(0);
  await contextB.close();
});
