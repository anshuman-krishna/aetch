import { expect, sql, test } from './world';

test('something is reported, taken down, and the log remembers', async ({ page, be }, {
  project,
}) => {
  const words = `Cheap watches here, ${project.name}.`;
  const why = `This is a wall for tattoos, ${project.name}.`;
  const [{ id }] = await sql<{ id: string }>(
    `INSERT INTO "Post" ("id", "authorId", "caption")
     SELECT 'c' || substr(md5(random()::text), 1, 24), "id", $1 FROM "User" WHERE "username" = 'pema'
     RETURNING "id"`,
    [words],
  );
  await be('noor');
  await page.goto(`/wall/${id}`);
  await page.locator('summary', { hasText: 'Report the post' }).click();
  await page.getByLabel('What is wrong with it').fill('These are watches.');
  await page.getByRole('button', { name: 'Report it' }).click();
  await expect(page.getByText('Thank you, somebody will look at it.')).toBeVisible();
  expect((await page.goto('/admin'))!.status()).toBe(404);

  await be('ida');
  await page.goto('/admin');
  const reported = page.getByRole('listitem').filter({ hasText: words });
  await expect(reported.getByText('These are watches.')).toBeVisible();
  await reported.getByLabel('It comes down', { exact: true }).check();
  await reported.getByLabel('Why').fill(why);
  await reported.getByRole('button', { name: 'Decide' }).click();
  await expect(reported).toHaveCount(0);
  expect((await page.goto(`/wall/${id}`))!.status()).toBe(404);

  await page.goto('/admin/log');
  await page.getByLabel('What was done').selectOption('took down');
  await expect(page).toHaveURL(/action=took/);
  await expect(page.getByText(why)).toBeVisible();

  await be('pema');
  await page.goto('/notices');
  await expect(page.getByRole('link', { name: `We took down a post: ${why}` })).toBeVisible();
});

test('somebody who is let go cannot come back in by themselves', async ({ page, be, browser }, {
  project,
}) => {
  const [{ id, username }] = await sql<{ id: string; username: string }>(
    `INSERT INTO "User" ("id", "email", "username", "name")
     VALUES ('c' || substr(md5(random()::text), 1, 24), $1 || '@away.test', 'away_' || $1, 'Away ' || $1)
     RETURNING "id", "username"`,
    [project.name],
  );
  const context = await browser.newContext();
  const theirs = await context.newPage();
  await be(username);
  await context.addCookies(await page.context().cookies());
  expect((await theirs.goto('/settings'))!.status()).toBe(200);
  await expect(theirs).toHaveURL(/\/settings$/);

  await be('ida');
  await page.goto(`/admin/people?q=${username}`);
  await page.getByRole('link', { name: `Away ${project.name}` }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/people/${id}$`));
  await page.getByLabel(/^Suspended/).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/^Suspended since/)).toBeVisible();
  await theirs.reload();
  await expect(theirs).toHaveURL(/\/sign-in\?next=/);
  await context.close();
});
