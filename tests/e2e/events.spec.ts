import { expect, sql, test } from './world';

test('somebody finds a convention, says they are going and takes it back', async ({ page, be }, {
  project,
}) => {
  const me = project.name === 'phone' ? 'sana' : 'otis';
  await be(me);
  await page.goto('/');
  await page.getByRole('link', { name: 'Conventions' }).click();
  await page.getByRole('link', { name: 'Hafennadel' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hafennadel');
  await expect(page.getByRole('link', { name: 'Tomas Reuter' })).toBeVisible();

  const [going, perhaps] = ['I am going', 'Perhaps'].map((name) =>
    page.getByRole('button', { name }),
  );
  const answer = async () =>
    (
      await sql<{ answer: string }>(
        `SELECT g."answer" FROM "EventGuest" g JOIN "User" u ON u."id" = g."userId"
         JOIN "Event" e ON e."id" = g."eventId"
         WHERE u."username" = $1 AND e."name" = 'Hafennadel'`,
        [me],
      )
    ).map((row) => row.answer);
  if ((await going.getAttribute('aria-pressed')) === 'true') await going.click();
  await expect(going).toHaveAttribute('aria-pressed', 'false');
  await going.click();
  await expect(going).toHaveAttribute('aria-pressed', 'true');
  expect(await answer()).toEqual(['GOING']);
  await perhaps.click();
  await expect(perhaps).toHaveAttribute('aria-pressed', 'true');
  await expect(going).toHaveAttribute('aria-pressed', 'false');
  expect(await answer()).toEqual(['INTERESTED']);
  await perhaps.click();
  await expect(perhaps).toHaveAttribute('aria-pressed', 'false');
  expect(await answer()).toEqual([]);

  // the file as often as somebody asks for it, and the page goes on after that
  for (let i = 0; i < 2; i++) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Calendar' }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(/^hafennadel-\d{4}\.ics$/);
  }
  await going.click();
  await expect(going).toHaveAttribute('aria-pressed', 'true');
});

test('an admin puts a convention up and takes it down', async ({ page, be }, { project }) => {
  const name = `Needle Days ${project.name}`;
  await be('ida');
  await page.goto('/events');
  await page.getByRole('link', { name: 'Add one' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('textbox', { name: 'City' }).fill('Ghent');
  await page.getByLabel('Country').fill('Belgium');
  await page.getByLabel('Opens, day').fill('2031-05-02');
  await page.getByLabel('Opens, time').fill('11:00');
  await page.getByLabel('Closes, day').fill('2031-05-01');
  await page.getByLabel('Closes, time').fill('20:00');
  await page.getByLabel('On the clock in').selectOption('Europe/Brussels');
  await page.getByRole('button', { name: 'Put it on the list' }).click();
  await expect(page.getByText('it closes before it opens')).toBeVisible();
  await page.getByLabel('Closes, day').fill('2031-05-04');
  await page.getByRole('button', { name: 'Put it on the list' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByText('2 to 4 May 2031')).toBeVisible();

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Take it down' }).click();
  await expect(page).toHaveURL('/events');
  await expect(page.getByText(name)).toHaveCount(0);
});
