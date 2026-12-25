import { readCard } from '@/lib/page-card';

test('prefers what a page says for sharing over its title', () => {
  const html = `<!doctype html><title>Home</title>
    <meta name="description" content="for search engines">
    <meta property="og:title" content="Moths &amp; other night things">
    <meta content='Drawn from a &quot;drawer&quot; I inherited' property='og:description'>
    <meta property="og:title" content="a second one">`;
  expect(readCard(html)).toEqual({
    title: 'Moths & other night things',
    description: 'Drawn from a "drawer" I inherited',
  });
});

test('makes do with a title, and says nothing without one', () => {
  expect(readCard('<title>\n  Just &#8220;this&#8221;\n</title>')).toEqual({
    title: 'Just “this”',
    description: null,
  });
  expect(readCard('<title> </title><meta name=description content=lonely>')).toBeNull();
  expect(readCard('')).toBeNull();
});

test('what comes out is text, cut to a size that fits', () => {
  const card = readCard(`<title>&#0;&lt;b&gt;bold&lt;/b&gt;${'!'.repeat(400)}</title>`)!;
  expect(card.title.startsWith('<b>bold</b>!')).toBe(true);
  expect(card.title).toHaveLength(160);
});

test.each([
  ['tags that never end', '<meta '.repeat(85_000)],
  ['titles that never end', '<title '.repeat(73_000)],
  ['quotes that never end', `<meta ${'a="'.repeat(170_000)}`],
  ['an attribute without a value', `<meta property=${' '.repeat(500_000)}>`],
  ['nothing but tags', '<meta name=a>'.repeat(39_000)],
])('a page made of %s does not keep us busy', (_, html) => {
  const start = performance.now();
  expect(readCard(html)).toBeNull();
  expect(performance.now() - start).toBeLessThan(1000);
});
