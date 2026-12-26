import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { codeAt, stepAt } from '../../src/server/totp';
import { expect, letterTo, readsWell, sql, test } from './world';

const linkIn = (letter: string) => letter.match(/http:\/\/\S+/)![0];

test('a new person gets in by mail, and the link works once', async ({ page }, { project }) => {
  const address = `new-${project.name}@example.test`;
  await page.goto('/settings');
  await expect(page).toHaveURL('/sign-in?next=%2Fsettings');
  await page.getByLabel('Mail address').fill(address);
  await page.getByRole('button', { name: 'Mail me a link' }).click();
  await expect(page.getByRole('heading', { name: 'Look in your mail' })).toBeVisible();

  const link = linkIn(await letterTo(address));
  await page.goto(link);
  await readsWell(page);
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();

  await page.getByLabel('Your name').fill('New Person');
  await readsWell(page);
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

test('with the second step on, the letter alone is not enough', async ({ page, be }, {
  project,
}) => {
  const who = project.name === 'phone' ? 'kiran' : 'felix';
  await be(who);
  await page.goto('/settings/two-factor');
  await page.getByRole('button', { name: 'Set it up' }).click();
  const secret = await page.locator('code').innerText();
  const code = (stepsOn: number) => codeAt(secret, stepAt(Date.now()) + stepsOn);
  await page.getByLabel('Then type the six digits it shows').fill(code(0));
  await page.getByRole('button', { name: 'Turn it on' }).click();
  await expect(page.getByRole('heading', { name: 'Write these down' })).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/settings');
  await page.getByLabel('Mail address').fill(`${who}@aetch.test`);
  await page.getByRole('button', { name: 'Mail me a link' }).click();
  await page.goto(linkIn(await letterTo(`${who}@aetch.test`)));
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/sign-in/code?next=%2Fsettings');
  await readsWell(page);
  await page.goto('/pinned');
  await expect(page).toHaveURL('/sign-in/code?next=%2Fpinned');

  const digits = page.getByLabel('Code from your authenticator app');
  await digits.fill('000000');
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByText('that code is wrong or already used')).toBeVisible();
  // a code works once, so this is the next one
  await digits.fill(code(1));
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page).toHaveURL('/pinned');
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

test('a server that misses a setting says which one, and stops', async () => {
  const next = ['node_modules/next/dist/bin/next', 'start', '-p', '0'];
  const server = spawn(process.execPath, next, {
    env: { ...process.env, NODE_ENV: 'production', AUTH_SECRET: '' },
  });
  try {
    let said = '';
    server.stderr.on('data', (chunk) => (said += chunk));
    const [code] = await once(server, 'close', { signal: AbortSignal.timeout(20_000) });
    expect(code).toBe(1);
    expect(said).toContain('AUTH_SECRET');
  } finally {
    server.kill();
  }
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
