import { mkdir } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, test } from './world';

// what the readme shows, taken from the seed by `npm run pictures`
test.use({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2 });

const beetle = 'Specimen: stag beetle';

/** From the top of the page to where `last` ends, so that nothing is cut in the middle. */
async function keep(page: Page, name: string, last: Locator) {
  await page.evaluate(async () => {
    (document.activeElement as HTMLElement).blur();
    const inView = (img: Element) => img.getBoundingClientRect().top < innerHeight;
    const seen = [...document.images].filter(inView);
    // one that waits until somebody scrolls to it would keep us waiting as well
    for (const img of seen) img.loading = 'eager';
    await Promise.all([document.fonts.ready, ...seen.map((img) => img.decode())]);
    // what a canvas was told last is on the screen one frame later
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const end = (await last.boundingBox())!;
  const clip = { x: 0, y: 0, width: 1280, height: Math.ceil(end.y + end.height) };
  await mkdir('docs', { recursive: true });
  await sharp(await page.screenshot({ clip, fullPage: true }))
    .resize({ width: 1600 })
    .webp({ quality: 82, effort: 6 })
    .toFile(`docs/${name}.webp`);
}

test('the try-on', async ({ page }) => {
  await page.goto('/try-on?design=specimen-stag-beetle');
  await page.getByRole('button', { name: 'Arm', exact: true }).click();
  await page.getByLabel('Width').fill('90');
  await expect(page.getByRole('img', { name: `${beetle} on the skin, 9.0 cm wide` })).toBeVisible();
  await expect(page.getByRole('button', { name: `${beetle}. Arrow keys move it` })).toBeVisible();
  const size = page.getByRole('heading', { name: 'Size' });
  await keep(page, 'try-on', page.locator('section').filter({ has: size }));
});

test('the flash wall', async ({ page }) => {
  await page.goto('/flash?sort=popular');
  // the last one of the second row
  await keep(page, 'flash', page.getByRole('main').getByRole('listitem').nth(8));
});

test('asking for a time', async ({ page, be }) => {
  await be('noor');
  await page.goto('/artists/tomas-reuter/book?design=specimen-stag-beetle');
  await page.getByLabel('Anything they should know').fill('On the inside, looking up.');
  const times = page.waitForResponse(/\/slots\?.*FOREARM/);
  await page.getByLabel('How wide, in cm').fill('9');
  await page.getByLabel('Where on you').selectOption('Forearm');
  await times;
  const time = page.locator('label').filter({ hasText: /^\d\d:\d\d$/ });
  await time.nth(3).click();
  await expect(page.getByRole('button', { name: /^Ask for \w+day/ })).toBeEnabled();
  await keep(page, 'book', page.getByRole('main'));
});
