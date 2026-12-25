import AxeBuilder from '@axe-core/playwright';
import { expect, hasNoOverflow, test } from './world';

/** Every page once, by day and by night, for whoever it is meant for. */
const pages: [path: string, as?: string, status?: number][] = [
  ['/'],
  ['/sign-in'],
  ['/flash'],
  ['/flash?kind=work'],
  ['/flash/emperor-moth'],
  ['/try-on'],
  ['/try-on?stencil'],
  ['/artists'],
  ['/artists/tomas-reuter'],
  ['/artists/tomas-reuter?show=work'],
  ['/shops'],
  ['/shops/studio-nachtfalter'],
  ['/shops/in/berlin'],
  ['/no-such-page', undefined, 404],
  ['/pinned', 'noor'],
  ['/try-on/kept', 'noor'],
  ['/settings', 'noor'],
  ['/settings/two-factor', 'noor'],
  ['/welcome/artist', 'noor'],
  ['/welcome/shop', 'noor'],
  ['/studio/flash', 'tomas'],
  ['/studio/profile', 'wren'],
  ['/studio/shop', 'tomas'],
  ['/studio/flash/new', 'tomas'],
];

for (const colorScheme of ['light', 'dark'] as const)
  for (const [path, as, status = 200] of pages)
    test(`${path} reads well by ${colorScheme === 'light' ? 'day' : 'night'}`, async ({
      page,
      be,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      if (as) await be(as);
      const answer = await page.goto(path);
      // the error pages and the sign-in read well too, so make sure this is the page itself
      expect(answer?.status()).toBe(status);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await hasNoOverflow(page);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html.slice(0, 160))]),
      ).toEqual([]);
      await expect(page).toHaveURL(path);
    });
