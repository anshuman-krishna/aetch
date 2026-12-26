import { nameOfDrawing, promptFor, sizeFor } from '@/lib/drawing-words';

const plain = { palette: 'BLACK', detail: 'SIMPLE' } as const;

test('says what was asked for, where it goes, and that it has to be on white paper', () => {
  const text = promptFor({
    ...plain,
    idea: 'a moth over a candle. ',
    style: 'DOTWORK',
    placement: 'FOREARM',
  });
  expect(text).toContain('A tattoo design: a moth over a candle.\n');
  expect(text).toContain('Style: dotwork.');
  expect(text).toContain('It goes on the forearm');
  expect(text).toContain('Black ink only');
  expect(text).toContain('plain white paper');
  expect(text).not.toContain('older tattoo');
});

test('a cover-up says what is there now, with or without an idea of what should be', () => {
  const old = { ...plain, covers: 'a faded name, 8 cm wide' };
  expect(promptFor(old)).toMatch(/^A tattoo design\.\nIt covers up .+: a faded name, 8 cm wide\./);
  expect(promptFor({ ...old, idea: 'a raven' })).toMatch(/^A tattoo design: a raven\.\nIt covers/);
  expect(nameOfDrawing(old)).toBe('Something over: a faded name, 8 cm wide');
  expect(nameOfDrawing({ ...old, idea: 'a raven' })).toBe('a raven');
});

test('leaves out what nobody picked', () => {
  for (const text of [
    promptFor({ ...plain, idea: 'a boat', style: null, placement: null }),
    promptFor({ ...plain, idea: 'a boat', style: 'OTHER', placement: 'OTHER' }),
  ]) {
    expect(text).not.toMatch(/undefined|null|Style|goes on|else/);
    expect(text.split('\n')).toHaveLength(4);
  }
});

test('the paper has the shape of the place', () => {
  expect(sizeFor('CALF')).toBe('1024x1536');
  expect(sizeFor('CHEST')).toBe('1536x1024');
  expect([sizeFor('HAND'), sizeFor(null), sizeFor()]).toEqual(Array(3).fill('1024x1024'));
});
