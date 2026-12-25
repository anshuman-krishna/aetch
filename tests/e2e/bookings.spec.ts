import { expect, letterTo, sql, test } from './world';

const time = /^\d\d:\d\d$/;

test('somebody asks for a time, the artist says yes, and it can still be cancelled', async ({
  page,
  be,
}, { project }) => {
  const [client, name, artist, design] =
    project.name === 'phone'
      ? ['otis', 'Otis Hale', 'rui', 'paper-crane']
      : ['lea', 'Léa Marchand', 'ines', 'big-red-rose'];
  await be(client);
  await page.goto(`/flash/${design}`);
  await page.getByRole('link', { name: /^Book it with/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Book /);

  // a bigger piece takes longer, and the page says so before anything is asked
  const work = page.getByText(/^Probably/);
  const small = await work.textContent();
  await page.getByLabel('How wide, in cm').fill('18');
  await expect(work).not.toHaveText(small!);
  await page.getByLabel('Anything they should know').fill('The left one, please.');
  await page.locator('label').filter({ hasText: time }).first().click();
  await page.getByRole('button', { name: /^Ask for \w+day \d+ \w+( \d{4})?, \d\d:\d\d$/ }).click();
  await expect(page).toHaveURL(/\/bookings\/c\w+$/);
  await expect(page.getByText(/has until .+ to answer/)).toBeVisible();
  const booking = page.url();
  expect(await letterTo(`${artist}@aetch.test`)).toContain(`${name} asks for`);

  await be(artist);
  await page.goto('/studio/bookings');
  await page.getByRole('link', { name }).first().click();
  await expect(page).toHaveURL(booking);
  await expect(page.getByText('The left one, please.')).toBeVisible();
  await page.getByLabel(/^Price/).fill('260');
  await page.getByLabel(`A word to ${name}`).fill('Eat something first.');
  await page.getByRole('button', { name: 'Say yes' }).click();
  await expect(page.getByRole('button', { name: 'Cancel it' })).toBeVisible();

  await be(client);
  await page.goto('/bookings');
  await page.goto(booking);
  await expect(page.getByText('Eat something first.')).toBeVisible();
  await expect(page.getByText('€260')).toBeVisible();
  expect(await letterTo(`${client}@aetch.test`)).toContain('said yes');
  const file = await page.request.get(
    booking.replace('/bookings/', '/api/bookings/') + '/calendar',
  );
  expect(await file.text()).toContain('STATUS:CONFIRMED');

  await page.getByRole('button', { name: 'Cancel it' }).click();
  await page.getByLabel(/^A word to/).fill('Broke my arm. Not the left one.');
  await page.getByRole('button', { name: 'Cancel it' }).click();
  await expect(page.getByText(`${name} cancelled`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel it' })).toHaveCount(0);

  await be(project.name === 'phone' ? 'lea' : 'otis');
  expect((await page.goto(booking))!.status()).toBe(404);
});

test('of two people looking at the same free time, the second is told', async ({
  page,
  be,
  browser,
}, { project }) => {
  const at =
    project.name === 'phone' ? '/artists/alma-lindqvist/book' : '/artists/june-okafor/book';
  const ask = async (who: typeof page) => {
    await who.goto(at);
    await who.getByLabel('What you have in mind').fill('A lighthouse that is switched off.');
    await who.locator('label').filter({ hasText: time }).first().click();
  };
  await be('sana');
  await ask(page);

  const context = await browser.newContext();
  const [session] = await page.context().cookies();
  await context.addCookies([session]);
  const second = await context.newPage();
  await ask(second);

  await page.getByRole('button', { name: /^Ask for/ }).click();
  await expect(page).toHaveURL(/\/bookings\/c\w+$/);
  await second.getByRole('button', { name: /^Ask for/ }).click();
  await expect(second.getByText('somebody just took that time, pick another')).toBeVisible();
  await context.close();
  await page.getByRole('button', { name: 'Cancel it' }).click();
  await page.getByRole('button', { name: 'Cancel it' }).click();
  await expect(page.getByText('Sana Yilmaz cancelled')).toBeVisible();
});

test('an artist decides on hours and days off', async ({ page, be }, { project }) => {
  const [artist, slug] =
    project.name === 'phone' ? ['mateo', 'mateo-quiroz'] : ['pema', 'pema-tamang'];
  await be(artist);
  await page.goto('/studio/hours');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    await page.getByRole('checkbox', { name: day }).setChecked(day === 'Sunday');
  await page.getByLabel('Sunday, from').fill('09:30');
  await page.getByLabel('Sunday, until').fill('13:00');
  await page.getByRole('button', { name: 'Save the week' }).click();
  await expect(page.getByText('saved')).toBeVisible();

  const free = async () => {
    const answer = await page.request.get(`/api/artists/${slug}/slots?widthCm=5`);
    const { days } = (await answer.json()) as { days: { day: string; starts: string[] }[] };
    return days.filter(({ starts }) => starts.length).map(({ day }) => day);
  };
  const [sunday] = await free();
  expect(new Date(sunday).getUTCDay()).toBe(0);
  await page.getByLabel('First day').fill(sunday);
  await page.getByLabel('Last day').fill(sunday);
  await page.getByRole('button', { name: 'Take them off' }).click();
  await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();
  expect(await free()).not.toContain(sunday);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(free).toContain(sunday);
});

test('whoever sat in the chair can say how it was', async ({ page, be }, { project }) => {
  // one of the two has already been reviewed, so finish another one
  const [client, artist] = project.name === 'phone' ? ['otis', 'rui'] : ['sana', 'tomas'];
  const [{ id }] = await sql<{ id: string }>(
    `UPDATE "Booking" b SET "status" = 'COMPLETED', "startsAt" = now() - interval '400 days', "endsAt" = now() - interval '399 days'
     FROM "User" u, "Artist" a JOIN "User" au ON au."id" = a."userId"
     WHERE b."clientId" = u."id" AND b."artistId" = a."id" AND u."username" = $1 AND au."username" = $2 AND b."status" = 'CONFIRMED'
       AND b."createdAt" < now() - interval '12 hours' -- from the seed, not from the test next to this one
     RETURNING b."id"`,
    [client, artist],
  );
  await be(client);
  await page.goto(`/bookings/${id}`);
  await page.getByText('4', { exact: true }).click();
  await page.getByLabel('A few words for the next person').fill(`Steady hands, ${project.name}.`);
  await page.getByRole('button', { name: 'Say it' }).click();
  await expect(page.getByRole('heading', { name: '4 of 5' })).toBeVisible();
  await page.getByRole('link', { name: artist === 'rui' ? 'Rui Telles' : 'Tomas Reuter' }).click();
  await expect(page.getByText(`Steady hands, ${project.name}.`)).toBeVisible();
});
