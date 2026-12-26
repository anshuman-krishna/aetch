import { expect, readsWell, test } from './world';

test('an idea becomes a drawing, goes on an arm, and is thrown away', async ({ page, be }, {
  project,
}) => {
  await be(project.name === 'phone' ? 'sana' : 'lea');
  const idea = `A heron on one leg, ${project.name}`;
  await page.goto('/try-on');
  await page.getByRole('link', { name: 'Describe it' }).click();
  await page.getByLabel('What it shows').fill(idea);
  await page.getByLabel('Where on you').selectOption({ label: 'Calf' });
  await page.getByRole('button', { name: 'Have it drawn' }).click();

  // nobody reloads: the page hears when it is there
  const mine = page.getByRole('listitem').filter({ hasText: idea });
  await expect(mine.getByRole('img', { name: idea })).toBeVisible({ timeout: 15_000 });
  await readsWell(page);
  await mine.getByRole('link', { name: 'Try it on' }).click();
  await expect(page).toHaveURL(/\/try-on\?drawing=c\w+$/);
  const onSkin = page.getByRole('button', { name: `${idea}. Arrow keys` });
  await expect(onSkin).toBeVisible();
  const theirs = page.url();

  await be('wren');
  await page.goto(theirs);
  await expect(page.getByRole('heading', { level: 1, name: 'Try it on' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Arrow keys/ })).toBeVisible();
  await expect(onSkin).toHaveCount(0);

  await be(project.name === 'phone' ? 'sana' : 'lea');
  await page.goto('/draw');
  await mine.getByRole('button', { name: 'Throw it away' }).click();
  await expect(mine).toHaveCount(0);
});

test('a cover-up asks what is there now, and a no is said in words', async ({ page, be }, {
  project,
}) => {
  await be(project.name === 'phone' ? 'noor' : 'otis');
  await page.goto('/draw');
  await page.getByRole('link', { name: 'Over an old one' }).click();
  await page.getByLabel('What is there now').fill('A swan that did not age well');
  await page.getByRole('button', { name: 'Have it drawn' }).click();
  await expect(page.getByText('This was turned down. Say it in other words.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText('Something over: A swan that did not age well')).toBeVisible();
});
