import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { practice, tones } from '../../src/tryon/practice';
import { expect, test } from './world';

/** A photo as a phone would send it, with the place it was taken in it. */
function aPhoto() {
  const { width, height, data } = practice('arm', tones[2], 600, 800);
  return sharp(data, { raw: { width, height, channels: 4 } })
    .removeAlpha()
    .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 43/1 0/1' } })
    .jpeg()
    .toBuffer();
}

test('a drawing can be moved, sized and printed without an account, and nothing is sent', async ({
  page,
}) => {
  const sent: string[] = [];
  page.on('request', (req) => {
    if (req.method() !== 'GET') sent.push(`${req.method()} ${req.url()}`);
  });
  await page.goto('/flash/koi-going-up');
  await page.getByRole('link', { name: 'Try it on' }).last().click();

  const drawing = page.getByRole('button', { name: /^Koi, going up\. Arrow keys/ });
  const before = (await drawing.boundingBox())!;
  await drawing.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowUp');
  await expect(async () => {
    expect((await drawing.boundingBox())!.y).toBeLessThan(before.y - 8);
  }).toPass();

  // smaller than the artist would tattoo it
  await page.getByLabel('Width').fill('60');
  await expect(page.getByText('does not tattoo this one under 9 cm')).toBeVisible();
  await page.getByLabel('Width').fill('100');
  await expect(page.getByText(/10\.0 by 1\d\.\d cm/)).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Koi, going up on the skin, 10.0 cm wide' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Print the stencil' }).click();
  const [pdf] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pdf to print' }).click(),
  ]);
  expect(pdf.suggestedFilename()).toBe('koi-going-up-stencil.pdf');
  expect((await readFile(await pdf.path())).toString('latin1', 0, 8)).toBe('%PDF-1.4');
  expect(sent).toEqual([]);
});

test('a drawing of your own can be tried on too, whatever kind of file it is', async ({ page }) => {
  await page.goto('/try-on');
  await expect(page.getByRole('button', { name: /Arrow keys move it/ })).toBeVisible();
  const lines = '<path d="M10 50 50 10 90 50Z" fill="none" stroke="#000" stroke-width="6"/>';
  await page.getByLabel('Your own').setInputFiles({
    name: 'mine.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60">${lines}</svg>`,
    ),
  });
  await expect(page.getByRole('button', { name: /^Your drawing\. Arrow keys/ })).toBeVisible();
  // the triangle is 94 by 49 with its stroke; the sheet it is on is 100 by 60
  await page.getByLabel('Width').fill('80');
  await expect(page.getByText(/^8\.0 by 4\.[0-4] cm/)).toBeVisible();
  await page.getByRole('button', { name: 'Print the stencil' }).click();
  await expect(page.getByRole('button', { name: 'Pdf to print' })).toBeEnabled();
});

test('a photo stays on the device until it is kept, and is there again after signing in', async ({
  page,
  be,
}, { project }) => {
  const uploads: string[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith('/api/try-ons')) uploads.push(req.method());
  });
  await page.goto('/try-on?design=big-red-rose');
  const photo = { name: 'arm.jpg', mimeType: 'image/jpeg', buffer: await aPhoto() };
  await page.getByLabel('My own photo').setInputFiles(photo);
  await expect(page.getByText('Drag the dots')).toBeVisible();
  await page.getByRole('button', { name: '2. Real size' }).click();
  await page.getByLabel(/tape measure/).fill('26');
  await page.getByRole('button', { name: 'Use it' }).last().click();
  await expect(page.getByText('Measured. It is 26.0 cm round the middle.')).toBeVisible();
  await page.getByLabel('Width').fill('90');

  await page.getByRole('button', { name: 'Sign in to keep it' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await be(project.name === 'phone' ? 'felix' : 'sana');
  await page.goto('/try-on?design=big-red-rose');
  await expect(page.getByText('Your photo is on this device only')).toBeVisible();
  await expect(page.getByText(/^9\.0 by/)).toBeVisible();
  expect(uploads).toEqual([]);

  await page.getByRole('button', { name: 'Keep it' }).click();
  await page.getByRole('link', { name: 'what you tried on' }).click();
  await expect(page.getByRole('img', { name: 'Big red rose, tried on' }).first()).toBeVisible();
  expect(uploads).toEqual(['POST']);

  const kept = page.locator('a[href^="/files/tryons/"]').first();
  const file = `${await kept.getAttribute('href')}`;
  const picture = await page.request.get(file);
  expect((await sharp(await picture.body()).metadata()).exif).toBeUndefined();
  await page.context().clearCookies();
  expect((await page.request.get(file)).status()).toBe(404);
});
