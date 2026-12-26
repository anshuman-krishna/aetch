import { expect, test } from './world';

test('the front page puts a drawing on an arm before anybody signs in', async ({ page }) => {
  await page.goto('/');
  const onArm = page.getByRole('button', { name: /Arrow keys move it/ });
  const wide = page.getByText(/^\d+\.\d cm\. Drag it\.$/);
  await expect(onArm).toBeVisible();

  const choice = page.getByRole('list', { name: 'Drawings to try' }).getByRole('button').nth(1);
  const title = (await choice.getByRole('img').getAttribute('alt'))!;
  await choice.click();
  await expect(onArm).toHaveAccessibleName(new RegExp(`^${title}\\.`));

  const before = parseFloat(await wide.innerText());
  for (let i = 0; i < 4; i++) await onArm.press('+');
  await expect(async () => {
    expect(parseFloat(await wide.innerText())).toBeGreaterThan(before);
  }).toPass();
  await page.getByLabel('Years later').fill('12');
  await expect(page.getByText('12 years')).toBeVisible();

  await page.getByRole('link', { name: 'Put it on a photo of you' }).click();
  await expect(page).toHaveURL(/\/try-on\?design=/);
  await expect(page.getByRole('button', { name: new RegExp(`^${title}\\. Arrow`) })).toBeVisible();
});

test('it follows one drawing to a free time with the one who drew it', async ({ page, be }) => {
  await be('sana');
  await page.goto('/');
  const journey = page.getByRole('region', { name: 'One drawing, all the way' });
  await expect(journey.getByRole('img', { name: /^The stencil of/ })).toBeVisible();
  const drawing = await journey.getByRole('link').first().innerText();
  await journey.getByRole('link', { name: 'Ask for a time' }).click();
  await expect(page).toHaveURL(/\/artists\/[a-z-]+\/book\?design=/);
  await expect(page.getByText(drawing).first()).toBeVisible();
});

test('a tab gets an icon, and a link to the site a picture', async ({ page }) => {
  await page.goto('/');
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  const picture = page.locator('meta[property="og:image"]');
  const addresses = [
    ...(await icons.evaluateAll((all) => all.map((one) => (one as HTMLLinkElement).href))),
    ...(await picture.evaluateAll((all) => all.map((one) => (one as HTMLMetaElement).content))),
  ];
  expect(addresses).toHaveLength(4);
  for (const address of addresses) {
    const answer = await page.request.get(address);
    expect([address, answer.status()]).toEqual([address, 200]);
    expect(answer.headers()['content-type']).toMatch(/^image\//);
  }
});
