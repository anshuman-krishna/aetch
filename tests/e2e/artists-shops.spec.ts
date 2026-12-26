import { expect, hasNoOverflow, test } from './world';

test('somebody finds an artist by what they do and where', async ({ page }) => {
  await page.goto('/artists');
  await page.getByLabel('Style').selectOption({ label: 'dotwork' });
  await expect(page).toHaveURL(/style=DOTWORK/);
  await page.getByRole('combobox', { name: 'City' }).selectOption({ label: 'Berlin' });
  await expect(page).toHaveURL(/city=Berlin/);
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Alma Lindqvist' })).toBeVisible();

  await page.getByRole('link', { name: 'Tomas Reuter' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tomas Reuter');
  await expect(page.getByRole('link', { name: 'Emperor moth' }).first()).toBeVisible();
  await page.getByRole('link', { name: /Finished work/ }).click();
  await expect(page.getByRole('link', { name: 'Stag beetle, healed' })).toBeVisible();
});

test('the sentence also works with the search box', async ({ page }) => {
  await page.goto('/artists');
  await page.getByRole('searchbox').fill('quiroz');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);
  await page.getByRole('searchbox').fill('nobody at all');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByText('Nobody like that here yet.')).toBeVisible();
});

test('a shop is found on the map, by city, and shows who works there', async ({ page }) => {
  await page.goto('/shops');
  await page.getByRole('link', { name: 'Lisbon' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shops in Lisbon');
  await page.getByRole('link', { name: 'Agulha & Filhos' }).click();
  await expect(page.getByRole('link', { name: 'Rui Telles' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Map' })).toHaveAttribute(
    'href',
    /openstreetmap\.org\/\?mlat=38\.714/,
  );
  await hasNoOverflow(page);
});

test('an artist joins a shop only by saying yes', async ({ page, be }, { project }) => {
  const [username, name] =
    project.name === 'phone' ? ['rui', 'Rui Telles'] : ['mateo', 'Mateo Quiroz'];
  await be('tomas');
  await page.goto('/studio/shop');
  await page.getByLabel('Username of an artist').fill(`@${username}`);
  await page.getByLabel('They are a').selectOption({ label: 'Guest' });
  await page.getByRole('button', { name: 'Ask them' }).click();
  await expect(page.getByText('They show up once they say yes')).toBeVisible();
  await page.goto('/shops/studio-nachtfalter');
  await expect(page.getByRole('link', { name })).toHaveCount(0);

  await be(username);
  await page.goto('/studio/profile');
  await expect(page.getByText('would like you on their team as guest')).toBeVisible();
  await page.getByRole('button', { name: 'Join them' }).click();
  await expect(page.getByText('Studio Nachtfalter in Berlin, guest')).toBeVisible();
  await page.goto('/shops/studio-nachtfalter');
  await expect(page.getByRole('link', { name }).first()).toBeVisible();
});

test('somebody opens a shop and puts it on the map', async ({ page, be, context }, { project }) => {
  const [username, name] =
    project.name === 'phone' ? ['kiran', 'The Upper Room'] : ['lea', 'Back Garden Tattoo'];
  await be(username);
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 48.8809, longitude: 2.3553, accuracy: 12 });
  await page.goto('/welcome/shop');
  await page.getByLabel('What it is called').fill(name);
  await page.getByRole('textbox', { name: 'City' }).fill('Paris');
  await page.getByLabel('Country').fill('France');
  await page.getByRole('button', { name: 'I am here' }).click();
  await expect(page.getByLabel('Where on the map')).toHaveValue('48.88090, 2.35530');
  await page.getByRole('button', { name: 'Open the page' }).click();
  await expect(page).toHaveURL(/\/studio\/shop$/);

  await page.goto('/shops/in/paris');
  await expect(page.getByRole('link', { name })).toBeVisible();
});
