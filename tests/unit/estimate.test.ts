import { estimate, inHours } from '@/lib/estimate';

const square = (side: number) => ({ widthCm: side, heightCm: side });

test.each([
  [5, 1],
  [11, 3],
  [17, 6],
  [27, 11.5],
])('a plain black piece of %d by %d cm', (side, hours) => {
  expect(estimate(square(side)).hours).toBe(hours);
});

test('what makes it slower', () => {
  const plain = estimate(square(17)).hours;
  expect(estimate({ ...square(17), palette: 'COLOUR' }).hours).toBeGreaterThan(plain);
  expect(estimate({ ...square(17), detail: 'INTRICATE' }).hours).toBeGreaterThan(plain);
  expect(estimate({ ...square(17), placement: 'RIBS' }).hours).toBeGreaterThan(plain);
  expect(estimate({ ...square(17), styles: ['REALISM'] }).hours).toBeGreaterThan(plain);
  expect(estimate({ ...square(17), detail: 'SIMPLE' }).hours).toBeLessThan(plain);
});

test('several styles count as the slowest one, not all of them on top of each other', () => {
  const realism = estimate({ ...square(17), styles: ['REALISM'] }).hours;
  expect(estimate({ ...square(17), styles: ['REALISM', 'JAPANESE', 'CHICANO'] }).hours).toBe(
    realism,
  );
});

test('nothing takes less than half an hour, and the range has the estimate in it', () => {
  expect(estimate({ widthCm: 0.5, heightCm: 0.5 })).toEqual({ hours: 0.5, from: 0.5, to: 0.5 });
  for (const side of [3, 8, 15, 30]) {
    const { hours, from, to } = estimate(square(side));
    expect(from).toBeLessThanOrEqual(hours);
    expect(to).toBeGreaterThanOrEqual(hours);
  }
});

test('hours, the way people say them', () => {
  expect(inHours({ from: 0.5, to: 0.5 })).toBe('½ hour');
  expect(inHours({ from: 1, to: 1 })).toBe('1 hour');
  expect(inHours({ from: 1, to: 1.5 })).toBe('1 to 1½ hours');
  expect(inHours({ from: 2.5, to: 3.5 })).toBe('2½ to 3½ hours');
  expect(inHours({ from: 10, to: 14 })).toBe('10 to 14 hours');
});
