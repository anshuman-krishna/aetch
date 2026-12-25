import { readTags, tagFrom } from '@/lib/tags';

test('tags come apart at spaces, commas and hash signs, each of them once', () => {
  expect(readTags(' #Healed, fine-line  #HEALED two_years ,,# ')).toEqual([
    'healed',
    'fine-line',
    'two-years',
  ]);
  expect(readTags('!!! ???')).toEqual([]);
  expect(readTags(Array.from({ length: 30 }, (_, i) => `t${i}`).join(' '))).toHaveLength(10);
  expect(readTags('x'.repeat(99))).toEqual(['x'.repeat(40)]);
});

test('tags are not only for the latin alphabet', () => {
  expect(readTags('#タトゥー टाटू Çiçek')).toEqual(['タトゥー', 'टाटू', 'çiçek']);
});

test('an address holds a tag only when it is one we would have made', () => {
  const read = (raw: string) => tagFrom.safeParse(raw).data;
  for (const tag of ['healed', 'fine-line', 'タトゥー', 'टाटू'])
    expect(read(encodeURIComponent(tag))).toBe(tag);
  for (const raw of ['', 'Healed', '-', 'a%20b', '%', '%E0%A4%A', 'x'.repeat(41), 'a%00b'])
    expect(read(raw)).toBeUndefined();
});
