import { expect, letterTo, sql, test } from './world';

test('a new person gets in by mail, and the link works once', async ({ page }, { project }) => {
  const address = `new-${project.name}@example.test`;
  await page.goto('/settings');
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
  await page.getByLabel('Mail address').fill(address);
  await page.getByRole('button', { name: 'Mail me a link' }).click();
  await expect(page.getByRole('heading', { name: 'Look in your mail' })).toBeVisible();

  const link = (await letterTo(address)).match(/http:\/\/\S+/)![0];
  await page.goto(link);
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();

  await page.getByLabel('Your name').fill('New Person');
  await page.getByLabel('Username').fill(`new-${project.name}`);
  await page.getByRole('button', { name: 'Come in' }).click();
  await expect(page).toHaveURL('/settings');
  await expect(page.getByText(address)).toBeVisible();

  await page.locator('summary', { hasText: 'Your account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.goto(link);
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('already used');
});

test('the password-free sign-in is not part of a production build', async ({ request }) => {
  expect((await request.get('/sign-in/dev')).status()).toBe(404);
  // somebody who exists, so nothing but the missing route is in the way
  const [{ id: userId }] = await sql<{ id: string }>(
    `SELECT "id" FROM "User" WHERE "username" = 'noor'`,
  );
  const answer = await request.post('/api/dev/sign-in', {
    data: { userId },
    headers: { 'sec-fetch-site': 'same-origin' },
  });
  expect(answer.status()).toBe(404);
  expect(answer.headers()['set-cookie']).toBeUndefined();
});

test('pages come with a policy that allows our own scripts and nothing else', async ({
  request,
}) => {
  const headers = (await request.get('/')).headers();
  const policy = headers['content-security-policy'];
  expect(policy).toMatch(/script-src 'self' 'nonce-[\w+/=]+' 'strict-dynamic';/);
  expect(policy).not.toContain('unsafe-eval');
  expect(headers).toMatchObject({
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
  });
  expect(headers['x-powered-by']).toBeUndefined();
});
