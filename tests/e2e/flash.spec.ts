import sharp from 'sharp';
import { expect, test } from './world';

test('finding a drawing', async ({ page }) => {
  await page.goto('/flash');
  await expect(page.getByText('35 on the wall')).toBeVisible();

  await page.getByLabel('Style').selectOption('JAPANESE');
  await expect(page).toHaveURL('/flash?style=JAPANESE');
  await expect(page.getByRole('link', { name: 'Koi, going up' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Big red rose' })).toHaveCount(0);

  await page.goto('/flash');
  await page.getByRole('searchbox').fill('rose');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page).toHaveURL('/flash?q=rose');
  await page.getByRole('link', { name: 'Big red rose' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Big red rose' })).toBeVisible();

  await page.getByText('Stencil', { exact: true }).click();
  await expect(page.getByRole('img', { name: 'Big red rose, line work only' })).toBeVisible();
});

test('stencils can be seen without a mouse', async ({ page }) => {
  await page.goto('/flash');
  const [rose, koi] = ['Big red rose', 'Koi, going up'].map((title) => page.getByAltText(title));
  await page.getByRole('link', { name: 'Big red rose' }).focus();
  await expect(rose).toHaveCSS('opacity', '0');
  await expect(koi).toHaveCSS('opacity', '1');

  const traced = page.waitForResponse((res) => res.url().endsWith('/stencil') && res.ok());
  await page.getByLabel('Show the stencils').press('Space');
  await expect(koi).toHaveCSS('opacity', '0');
  await traced;
  await page.getByLabel('Show the stencils').press('Space');
  await expect(koi).toHaveCSS('opacity', '1');
});

test('the wall asks for nothing that is not there', async ({ page }) => {
  const answers: string[] = [];
  page.on('response', (res) => answers.push(`${res.status()} ${new URL(res.url()).pathname}`));
  await page.goto('/flash');
  // links are fetched ahead of time as soon as they can be seen
  await expect.poll(() => answers.filter((one) => one.includes(' /artists/'))).not.toEqual([]);
  await page.waitForLoadState('networkidle');
  expect(answers.filter((one) => !/^[23]/.test(one))).toEqual([]);
});

test('the wall goes on over several sheets', async ({ page }) => {
  await page.goto('/flash');
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page.getByText('Sheet 2 of 2')).toBeVisible();
  await page.getByRole('link', { name: 'Previous' }).click();
  await expect(page.getByText('Sheet 1 of 2')).toBeVisible();
});

test('pinning a drawing keeps it, and a sheet can be shared', async ({ page, be, browser }, {
  project,
}) => {
  await be(project.name === 'phone' ? 'felix' : 'sana');
  await page.goto('/flash/whale-not-to-scale');
  const pin = page.getByRole('button', { name: /Pin/ }).first();
  if ((await pin.getAttribute('aria-pressed')) === 'true') await pin.click();
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');

  await page.locator('summary', { hasText: 'Sheets' }).click();
  await page.getByLabel('New sheet').fill('Sea things');
  await page.getByRole('button', { name: 'Start it with this one' }).click();
  await expect(page.getByRole('checkbox', { name: 'Sea things' })).toBeChecked();

  await page.goto('/pinned');
  await expect(page.getByRole('link', { name: 'Whale, not to scale' })).toBeVisible();
  await page.getByRole('link', { name: /Sea things/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sea things' })).toBeVisible();

  const stranger = await browser.newPage();
  expect((await stranger.goto(page.url()))!.status()).toBe(404);
  await page.getByLabel('Anybody with the link can see it').check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('saved')).toBeVisible();
  expect((await stranger.goto(page.url()))!.status()).toBe(200);
  await stranger.close();
});

test('an artist hangs up a drawing and takes it down again', async ({ page, be }, { project }) => {
  await be(project.name === 'phone' ? 'mateo' : 'june');
  const title = `Test piece ${project.name}`;
  await page.goto('/studio/flash/new');
  const picture = sharp({ create: { width: 200, height: 260, channels: 3, background: '#fff' } });
  const buffer = await picture.png().toBuffer();
  await page.getByLabel('Picture').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer });
  await page.getByLabel('Title').fill(title);
  await page.getByText('Dotwork', { exact: true }).click();
  await page.getByRole('button', { name: 'Hang it up' }).click();
  await expect(page).toHaveURL('/studio/flash');

  await page.getByRole('link', { name: title }).click();
  await page.getByRole('button', { name: 'Take it down' }).click();
  await expect(page).toHaveURL('/studio/flash');
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});
