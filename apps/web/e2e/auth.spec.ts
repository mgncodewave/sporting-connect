import { expect, test, type APIRequestContext } from '@playwright/test';

// M01-01, M01-02 — sign-up with email OTP, sign-out, sign-in, route protection.
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const PASSWORD = 'Sport2026Connect!';

async function readOtp(request: APIRequestContext, email: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length) {
      const msg = (await (await request.get(`${MAILPIT}/api/v1/message/${messages[0]!.ID}`)).json()) as {
        Text: string;
      };
      const code = msg.Text.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('OTP email not received');
}

test('protected routes redirect anonymous users to login', async ({ page }) => {
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);
});

test('sign up, verify by OTP, sign out, sign in', async ({ page, request }, info) => {
  const email = `e2e-${info.project.name}-${Date.now()}@test.local`;

  await page.goto('/signup');
  await page.getByLabel('Prénom').fill('Awa');
  await page.getByLabel('Nom', { exact: true }).fill('Ndong');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer un compte' }).click();

  await expect(page).toHaveURL(/\/verify$/);
  expect(page.url()).not.toContain(email.split('@')[0]); // no PII in URL
  await page.getByLabel('Code de vérification').fill(await readOtp(request, email));
  await page.getByRole('button', { name: 'Vérifier mon e-mail' }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour, Awa');

  const cookies = await page.context().cookies();
  const session = cookies.filter((c) => c.name.startsWith('sb-'));
  expect(session.length).toBeGreaterThan(0);
  for (const c of session) {
    expect(c.httpOnly).toBe(true);
    expect(c.sameSite).toBe('Lax');
  }

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('WrongPassword123');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect.');

  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/app$/);
});
