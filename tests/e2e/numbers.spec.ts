import { expect, test } from './world';

test('an artist goes along the days of their numbers', async ({ page, be }) => {
  await be('tomas');
  await page.goto('/studio');
  const chart = page.getByRole('slider', { name: 'Looked at, day by day' });
  await expect(chart).toHaveAttribute('aria-valuetext', /^\d+ in all$/);
  // the page can be there a moment before it listens
  await expect(async () => {
    await chart.press('Home');
    await expect(chart).toHaveAttribute('aria-valuetext', /^\d+ [A-Z][a-z]+: \d+$/, {
      timeout: 1000,
    });
  }).toPass();
  const said = (await chart.getAttribute('aria-valuetext'))!;
  await chart.press('ArrowRight');
  await expect(chart).not.toHaveAttribute('aria-valuetext', said);

  const figure = page.getByRole('figure').filter({ has: chart });
  await figure.getByText('As a table').click();
  const [day, count] = said.split(': ');
  await expect(figure.getByRole('row', { name: `${day} ${count}`, exact: true })).toBeVisible();
  await expect(figure.getByRole('row')).toHaveCount(31);
});
