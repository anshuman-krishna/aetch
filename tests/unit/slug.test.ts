import { slugify } from '@/lib/slug';

test.each([
  ['Hello World', 'hello-world'],
  ['Japanese Dragon!! Sleeve?', 'japanese-dragon-sleeve'],
  ['  too   many    spaces  ', 'too-many-spaces'],
  ['---edge---', 'edge'],
  ['São Tomé: Rose & Dagger', 'sao-tome-rose-dagger'],
  ['ink_42', 'ink-42'],
  ['龍', ''],
  ['', ''],
])('%s becomes %s', (text, slug) => {
  expect(slugify(text)).toBe(slug);
});

test('a long title is cut without a dangling dash', () => {
  const slug = slugify('a'.repeat(59) + ' tail');
  expect(slug).toBe('a'.repeat(59));
});
