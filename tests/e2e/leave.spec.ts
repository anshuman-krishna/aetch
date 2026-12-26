import { expect, sql, test } from './world';

test('somebody deletes their account, and it is gone', async ({ page, be }, { project }) => {
  const username = `leaving-${project.name}`;
  await sql(
    `INSERT INTO "User" ("id", "email", "username", "name")
     VALUES ('c' || substr(md5(random()::text), 1, 24), $1, $2, 'Going Soon')`,
    [`${username}@aetch.test`, username],
  );
  await be(username);
  await page.goto('/settings');
  await page.getByText('Delete your account').click();
  const name = page.getByLabel(`Type ${username} to go on`);
  await name.fill('somebody-else');
  await page.getByRole('button', { name: 'Delete it for good' }).click();
  await expect(page.getByText('that is not your username')).toBeVisible();
  await name.fill(username);
  await page.getByRole('button', { name: 'Delete it for good' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  expect((await page.goto(`/people/${username}`))!.status()).toBe(404);
  expect(await sql('SELECT 1 FROM "User" WHERE "username" = $1', [username])).toHaveLength(0);
});
