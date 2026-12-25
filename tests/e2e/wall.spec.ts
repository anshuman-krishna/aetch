import sharp from 'sharp';
import { expect, readsWell, sql, test } from './world';

const photo = () =>
  sharp({ create: { width: 640, height: 800, channels: 3, background: '#b98' } })
    .jpeg()
    .toBuffer();

test('somebody puts up a picture, somebody else likes it and says something', async ({ page, be }, {
  project,
}) => {
  const [author, other, name] =
    project.name === 'phone' ? ['kiran', 'otis', 'Otis Hale'] : ['lea', 'sana', 'Sana Yilmaz'];
  const words = `Two weeks old, ${project.name}.`;
  await be(author);
  await page.goto('/wall');
  await page.getByRole('link', { name: 'Put something up' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'arm.jpg',
    mimeType: 'image/jpeg',
    buffer: await photo(),
  });
  await page.getByLabel('What the picture shows').fill('A plain brown rectangle');
  await page.getByLabel('A few words').fill(words);
  await page.getByLabel('Tags').fill('#Healed first-one');
  await page.getByRole('button', { name: 'Put it up' }).click();
  await expect(page).toHaveURL(/\/wall\/c\w+$/);
  const post = page.url();
  await expect(page.getByRole('img', { name: 'A plain brown rectangle' })).toBeVisible();

  await be(other);
  await page.goto('/wall');
  await page
    .getByRole('listitem')
    .filter({ hasText: words })
    .getByRole('link', { name: 'A plain brown rectangle' })
    .click();
  await expect(page).toHaveURL(post);
  const like = page.getByRole('button', { name: /^Like the post/ });
  await like.click();
  await expect(page.getByRole('button', { name: /^Liked the post/ })).toHaveText(/1$/);
  await page.getByLabel('Say something').fill('Which one of you is the rectangle?');
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.getByRole('heading', { name: 'One comment' })).toBeVisible();
  await expect(page.getByText('Which one of you is the rectangle?')).toBeVisible();

  await be(author);
  await page.goto('/notices');
  await expect(page.getByRole('link', { name: `${name} likes your post` })).toBeVisible();
  await page.getByRole('link', { name: `${name} on your post: Which one` }).click();
  await expect(page).toHaveURL(post);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('heading', { name: 'No comments' })).toBeVisible();
  await page.getByRole('button', { name: 'Take it down' }).click();
  await expect(page).toHaveURL(/\/wall$/);
  expect((await page.goto(post))!.status()).toBe(404);
});

test('following somebody puts their posts on your own page of the wall', async ({ page, be }, {
  project,
}) => {
  const who = project.name === 'phone' ? 'pema' : 'wren';
  await sql(
    `DELETE FROM "Follow" WHERE "followerId" = (SELECT "id" FROM "User" WHERE "username" = $1)`,
    [who],
  );
  await be(who);
  const theirs = page.getByText('Sleeve fund: 41 %.');
  await page.goto('/wall?show=following');
  await expect(page.getByRole('link', { name: 'People you follow' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(theirs).toHaveCount(0);

  await page.goto('/people/otis');
  // the button says so at once, the page after this one only when it has been written down
  const written = page.waitForResponse((res) => res.url().endsWith('/follow') && res.ok());
  await page.getByRole('button', { name: /^Follow Otis Hale/ }).click();
  await expect(page.getByRole('button', { name: /^Following Otis Hale/ })).toBeVisible();
  await written;
  await page.goto('/wall?show=following');
  await expect(theirs).toBeVisible();
});

test('pressing twice in a hurry ends where the page says it does', async ({ page, be }, {
  project,
}) => {
  await be(project.name === 'phone' ? 'otis' : 'sana');
  // the first request takes its time, so a second one sent next to it would overtake it
  const order: string[] = [];
  let [first, answered] = [true, 0];
  page.on('requestfinished', (req) => {
    if (req.url().endsWith('/pin')) answered++;
  });
  await page.route('**/api/designs/*/pin', async (route) => {
    const wait = first ? 600 : 0;
    first = false;
    await new Promise((done) => setTimeout(done, wait));
    order.push(route.request().method());
    await route.continue();
  });
  await page.goto('/flash/whale-not-to-scale');
  const pin = page.getByRole('button', { name: /Pin/ }).first();
  const before = await pin.getAttribute('aria-pressed');
  await pin.dblclick();
  await expect(pin).toHaveAttribute('aria-pressed', before!);
  await expect.poll(() => order).toEqual(before === 'true' ? ['DELETE', 'PUT'] : ['PUT', 'DELETE']);
  await expect.poll(() => answered).toBe(2);
  await page.reload();
  await expect(pin).toHaveAttribute('aria-pressed', before!);
});

test('a tag leads to everything else that carries it', async ({ page }) => {
  await page.goto('/wall');
  await page.getByRole('link', { name: '#healed' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('#healed');
  await expect(page.getByText('Lucanus cervus')).toBeVisible();
  await readsWell(page);
});

test('an address with nonsense in it shows the latest', async ({ page }) => {
  await page.goto('/wall?show=toString&page=constructor');
  await expect(page.getByRole('link', { name: 'Latest' })).toHaveAttribute('aria-current', 'page');
});

test('looking is for everybody, putting something up is not', async ({ page }) => {
  await page.goto('/wall/new');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.goto('/wall?show=following');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});
