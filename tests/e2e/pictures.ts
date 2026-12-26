import { mkdir } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, test } from './world';

// what the readme shows, taken from the seed by `npm run pictures`
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

const beetle = 'Specimen: stag beetle';

async function keep(page: Page, name: string) {
  await page.evaluate(async () => {
    const inView = (img: Element) => img.getBoundingClientRect().top < innerHeight;
    const seen = [...document.images].filter(inView);
    // one that waits until somebody scrolls to it would keep us waiting as well
    for (const img of seen) img.loading = 'eager';
    await Promise.all([document.fonts.ready, ...seen.map((img) => img.decode())]);
    // what a canvas was told last is on the screen one frame later
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await mkdir('docs', { recursive: true });
  await sharp(await page.screenshot())
    .resize({ width: 1600 })
    .webp({ quality: 82, effort: 6 })
    .toFile(`docs/${name}.webp`);
}

test('the try-on', async ({ page }) => {
  await page.goto('/try-on?design=specimen-stag-beetle');
  await page.getByLabel('Width').fill('90');
  await expect(page.getByRole('img', { name: `${beetle} on the skin, 9.0 cm wide` })).toBeVisible();
  await expect(page.getByRole('button', { name: `${beetle}. Arrow keys move it` })).toBeVisible();
  await keep(page, 'try-on');
});

test('the flash wall', async ({ page }) => {
  await page.goto('/flash');
  await keep(page, 'flash');
});

test('asking for a time', async ({ page, be }) => {
  await be('noor');
  await page.goto('/artists/tomas-reuter/book?design=specimen-stag-beetle');
  await page.getByLabel('Anything they should know').fill('On the inside of the arm, looking up.');
  const time = page.locator('label').filter({ hasText: /^\d\d:\d\d$/ });
  await time.nth(3).click();
  await expect(page.getByRole('button', { name: /^Ask for \w+day/ })).toBeEnabled();
  await keep(page, 'book');
});
