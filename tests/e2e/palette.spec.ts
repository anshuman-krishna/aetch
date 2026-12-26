import { expect, readsWell, test } from './world';

test('ctrl and k finds a drawing, an artist and a page without the mouse', async ({ page }) => {
  await page.goto('/notes');
  const box = page.getByRole('combobox', { name: /^A page, a drawing/ });
  // the page can be there a moment before it listens
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(box).toBeFocused({ timeout: 1000 });
  }).toPass();
  await readsWell(page);

  await box.fill('ringed');
  const hit = page.getByRole('option', { name: /Ringed planet/ });
  await expect(hit).toHaveAttribute('aria-selected', 'true');
  // the enter that ends a japanese word is not meant for us
  await box.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/flash\/ringed-planet/);
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Find something' }).click();
  await expect(box).toHaveValue('');
  await box.fill('lisbon');
  await expect(page.getByRole('option', { name: /Artist, Lisbon/ }).first()).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('option', { name: /in the flash/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});
