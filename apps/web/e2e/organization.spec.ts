import { expect, test } from '@playwright/test';
import { PASSWORD, readOtp, signUp, totp, uniqueEmail } from './helpers';

// S1 DoD — M02-01 wizard, M01-03 admin 2FA, M01-05 invitation, M01-04 role-based access, M01-02 recovery.
test('create an organization, secure the admin with 2FA, invite a treasurer', async ({
  browser,
  page,
  request,
}, info) => {
  test.setTimeout(120_000); // two accounts, two email round-trips and a 2FA enrolment
  const adminEmail = uniqueEmail('admin', info.project.name);
  const treasurerEmail = uniqueEmail('treso', info.project.name);
  const orgName = `AS Test ${info.project.name} ${Date.now()}`;

  await page.goto('/signup');
  await signUp(page, request, 'Awa', adminEmail);
  await expect(page).toHaveURL(/\/app$/);

  // Wizard, steps 1 to 4.
  await page.getByRole('link', { name: 'Créer une organisation' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Choisissez un type de structure.')).toBeVisible();
  await page.getByLabel('Club').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel("Nom de l'organisation").fill(orgName);
  await page.getByLabel('Téléphone').fill('+24101020304');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Football').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByLabel('Fuseau horaire')).not.toHaveValue('');
  await page.getByRole('button', { name: "Créer l'organisation" }).click();

  // Step 5: 2FA is mandatory for the new administrator.
  await expect(page).toHaveURL(/\/mfa\?next=/);
  await expect(page.getByText('Obligatoire pour les administrateurs')).toBeVisible();
  const secret = (await page.getByTestId('totp-secret').textContent())!.trim();
  await page.getByLabel('Code à 6 chiffres').fill(totp(secret));
  await page.getByRole('button', { name: 'Activer la double authentification' }).click();
  await expect(page).toHaveURL(/\/settings\?welcome=1$/);
  await expect(page.getByText('Votre organisation est créée')).toBeVisible();

  // Language and time zone are picked from lists; the choice is saved.
  await page.getByLabel('Fuseau horaire').selectOption('Europe/Paris');
  await expect(page.getByText(/^Aperçu :/)).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Fuseau horaire')).toHaveValue('Europe/Paris');

  // Invitation link for a treasurer.
  await page.getByLabel('E-mail de la personne invitée').fill(treasurerEmail);
  await page.getByLabel('Rôle', { exact: true }).selectOption({ label: 'Trésorier' });
  await page.getByRole('button', { name: "Créer le lien d'invitation" }).click();
  const link = await page.getByTestId('invite-link').inputValue();
  expect(link).toMatch(/\/invite\/[0-9a-f]{64}$/);
  await expect(page.getByText(treasurerEmail)).toBeVisible();

  // The treasurer opens the link in another browser, creates an account and joins.
  const other = await browser.newContext({ ...info.project.use });
  const tPage = await other.newPage();
  await tPage.goto(link);
  await expect(tPage).toHaveURL(/\/login\?next=/);
  await tPage.getByRole('link', { name: 'Créer un compte' }).click();
  await signUp(tPage, request, 'Bintou', treasurerEmail);
  await expect(tPage).toHaveURL(/\/invite\//);
  await expect(tPage.getByText(orgName)).toBeVisible();
  await tPage.getByRole('button', { name: "Accepter l'invitation" }).click();
  await expect(tPage.getByRole('heading', { level: 1 })).toHaveText(orgName);

  // Role-based access: a treasurer cannot invite nor edit the organization.
  await tPage.getByRole('link', { name: 'Paramètres' }).first().click();
  await expect(tPage.getByText("Vous n'avez pas les droits pour modifier ces informations.")).toBeVisible();
  await expect(tPage.getByRole('heading', { name: 'Invitations' })).toHaveCount(0);

  // The link is single use.
  await tPage.goto(link);
  await expect(tPage.getByText('Cette invitation a déjà été utilisée.')).toBeVisible();
  await other.close();

  // Admin sees the new member.
  await page.reload();
  await expect(page.getByText(treasurerEmail).first()).toBeVisible();
});

test('forgot password: code by email, then a new password', async ({ page, request }, info) => {
  const email = uniqueEmail('reset', info.project.name);
  const newPassword = 'Nouveau2026Mot!';
  await page.goto('/signup');
  await signUp(page, request, 'Paul', email);
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();

  await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByRole('button', { name: 'Recevoir un code' }).click();
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel('Code de vérification').fill(await readOtp(request, email, 'Réinitialisation'));
  await page.getByRole('button', { name: 'Continuer' }).click();

  await expect(page).toHaveURL(/\/app\/account\/password$/);
  await page.getByLabel('Nouveau mot de passe').fill(newPassword);
  await page.getByLabel('Confirmez le mot de passe').fill(newPassword);
  await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click();
  await expect(page.getByText('Mot de passe modifié.')).toBeVisible();

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'incorrect' })).toBeVisible();
  await page.getByLabel('Mot de passe').fill(newPassword);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/app$/);
});
