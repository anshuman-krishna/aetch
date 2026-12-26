import { expect, letterTo, readsWell, signIn, sql, test } from './world';

test('two people write to each other, and nobody has to reload', async ({ page, be, browser }, {
  project,
}) => {
  const [client, name, artist, slug] =
    project.name === 'phone'
      ? ['otis', 'Otis Hale', 'mateo', 'mateo-quiroz']
      : ['lea', 'Léa Marchand', 'tomas', 'tomas-reuter'];
  const theirs = await browser.newContext();
  await signIn(theirs, artist);
  const desk = await theirs.newPage();
  await desk.goto('/flash');
  const mail = desk.getByRole('link', { name: /^Messages/ });
  await expect(mail).toHaveAccessibleName('Messages');

  await be(client);
  await page.goto(`/artists/${slug}`);
  await page.getByRole('link', { name: 'Write to them' }).click();
  await expect(page).toHaveURL(`/messages/${artist}`);
  const field = page.getByRole('textbox', { name: /^Write to/ });
  await field.fill('Is the next free day really in January?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(field).toHaveValue('');
  expect(await letterTo(`${artist}@aetch.test`)).toContain('really in January?');

  // the artist is looking at something else, and their page says so by itself
  await expect(mail).toHaveAccessibleName('Messages, 1 new');
  await mail.click();
  await desk.getByRole('link', { name }).click();
  await expect(desk.getByRole('log')).toContainText('really in January?');
  await expect(mail).toHaveAccessibleName('Messages');
  await desk.getByRole('textbox', { name: /^Write to/ }).fill('Sooner, if you like mornings.');
  await desk.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByRole('log')).toContainText('Sooner, if you like mornings.');
  await readsWell(page);
  await theirs.close();
});

test('what could not be sent is not lost', async ({ page, be, context }) => {
  await be('sana');
  await page.goto('/messages/tomas');
  const field = page.getByRole('textbox', { name: /^Write to/ });
  await context.setOffline(true);
  await field.fill('About the pillow');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(
    'no connection right now, nothing was changed',
  );
  await expect(field).toHaveValue('About the pillow');
  await expect(page.getByRole('log')).not.toContainText('About the pillow');
});

test('strangers cannot be written to, and the bell empties once it was looked at', async ({
  page,
  be,
}, { project }) => {
  await be(project.name === 'phone' ? 'pema' : 'wren');
  expect((await page.goto('/messages/ida'))!.status()).toBe(404);

  await be(project.name === 'phone' ? 'otis' : 'noor');
  await page.goto('/notices');
  const bell = page.getByRole('link', { name: /^News/ });
  await expect(page.getByRole('listitem').filter({ hasText: 'said yes to' }).first()).toBeVisible();
  await expect(bell).toHaveAccessibleName('News');
  await page
    .getByRole('link', { name: /said yes to/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/bookings\/c\w+$/);
});

test('the door can be closed on somebody, and opened again', async ({ page, be, browser }, {
  project,
}) => {
  const [client, name, artist, theirName, slug] =
    project.name === 'phone'
      ? ['lea', 'Léa Marchand', 'rui', 'Rui Telles', 'rui-telles']
      : ['otis', 'Otis Hale', 'alma', 'Alma Lindqvist', 'alma-lindqvist'];
  await be(client);
  await page.goto(`/messages/${artist}`);
  const field = page.getByRole('textbox', { name: /^Write to/ });
  await field.fill('And another thing');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(field).toHaveValue('');

  const theirs = await browser.newContext();
  await signIn(theirs, artist);
  const desk = await theirs.newPage();
  await desk.goto(`/messages/${client}`);
  await desk.getByText('No more from them').click();
  await readsWell(desk);
  await desk.getByRole('button', { name: 'No more' }).click();
  await expect(desk.getByText(`You do not want to hear from ${name}.`)).toBeVisible();
  await expect(desk.getByRole('textbox', { name: /^Write to/ })).toHaveCount(0);

  // the page the other one still has open does not know yet, and says so in a sentence
  await field.fill('Hello?');
  await page.getByRole('button', { name: 'Send' }).click();
  const main = page.getByRole('main');
  await expect(main.getByRole('alert')).toHaveText(`${theirName} is not taking messages`);
  await page.reload();
  await expect(main.getByText(`${theirName} is not taking messages.`)).toBeVisible();
  await expect(field).toHaveCount(0);
  await page.goto(`/artists/${slug}/book`);
  await expect(main.getByText(`${theirName} is not taking bookings right now.`)).toBeVisible();

  // the same goes for what they put on the wall
  const [post] = await sql<{ id: string }>(
    `INSERT INTO "Post" ("id", "authorId", "caption")
     SELECT 'c' || substr(md5(random()::text), 1, 24), "id", 'Healed, after a year.'
     FROM "User" WHERE "username" = $1 RETURNING "id"`,
    [artist],
  );
  await page.goto(`/wall/${post.id}`);
  await expect(main.getByText(`${theirName} is not taking comments.`)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Say something' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Like/ }).click();
  await expect(main.getByText(`${theirName} is not taking likes`)).toBeVisible();
  await readsWell(page);

  await desk.goto('/settings');
  const shut = desk.getByRole('region', { name: 'Who you do not want to hear from' });
  await expect(shut.getByRole('link', { name })).toBeVisible();
  await shut.getByRole('button', { name: 'Let them in again' }).click();
  await expect(shut).toHaveCount(0);
  await page.goto(`/messages/${artist}`);
  await expect(field).toBeVisible();
  await theirs.close();
});
