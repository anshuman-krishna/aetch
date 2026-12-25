import { frame, named, onMap, readSpot, writeSpot } from '@/lib/map';

describe('reading a place', () => {
  test.each([
    ['38.7139, -9.1334', 38.7139, -9.1334],
    ['  -36.85 174.76 ', -36.85, 174.76],
    ['https://www.openstreetmap.org/#map=17/38.71390/-9.13340', 38.7139, -9.1334],
    ['https://maps.example/place/Studio/@52.497,13.4301,17z/data=!3m1', 52.497, 13.4301],
  ])('%s', (text, latitude, longitude) => {
    expect(readSpot(text)).toEqual({ latitude, longitude });
  });

  test.each(['', 'Rua da Agulha 12', '91.5, 10.5', '12.5, 181.5', '12, 14'])('not %p', (text) =>
    expect(readSpot(text)).toBeNull(),
  );

  test('what we write we can read, whole degrees too', () => {
    const spot = { latitude: 38, longitude: -9.5 };
    expect(readSpot(writeSpot(spot))).toEqual(spot);
  });
});

describe('the piece of the map that is shown', () => {
  const lisbon = { latitude: 38.71, longitude: -9.13 };
  const melbourne = { latitude: -37.81, longitude: 144.96 };

  test.each([
    ['one city', [lisbon]],
    ['two ends of the world', [lisbon, melbourne]],
    [
      'north to south',
      [
        { latitude: 70, longitude: 20 },
        { latitude: -50, longitude: 21 },
      ],
    ],
  ])('has every pin on it: %s', (_, spots) => {
    const { x, y, width, height } = frame(spots, 2.9);
    expect(width / height).toBeCloseTo(2.9, 6);
    for (const at of spots.map(onMap)) {
      expect(at.x).toBeGreaterThan(x);
      expect(at.x).toBeLessThan(x + width);
      expect(at.y).toBeGreaterThan(y);
      expect(at.y).toBeLessThan(y + height);
    }
  });

  test('is still a map when there are no shops', () => {
    expect(Object.values(frame([], 2)).every(Number.isFinite)).toBe(true);
  });

  test('is on the same scale as the coastline', () => {
    // greenwich and the equator are 0,0; 60 degrees north is at 75.46 in mercator degrees
    expect(onMap({ latitude: 0, longitude: 0 }).y).toBeCloseTo(0, 9);
    expect(onMap({ latitude: 60, longitude: 0 }).y).toBeCloseTo(-75.456, 2);
  });
});

test('of two cities too close together, the one with more shops keeps its name', () => {
  const near = [
    { name: 'Almada', latitude: 38.68, longitude: -9.16, count: 1 },
    { name: 'Lisbon', latitude: 38.71, longitude: -9.13, count: 9 },
    { name: 'Berlin', latitude: 52.5, longitude: 13.4, count: 2 },
  ];
  expect([...named(near, 1).keys()].map(({ name }) => name)).toEqual(['Lisbon', 'Berlin']);
});

test('a name that would run off the map goes on the other side of its pin', () => {
  const pins = [
    { name: 'Lisbon', latitude: 38.71, longitude: -9.13, count: 1 },
    { name: 'Melbourne', latitude: -37.81, longitude: 144.96, count: 1 },
  ];
  expect([...named(pins, 3, 155).values()]).toEqual(['right', 'left']);
  expect([...named(pins, 3).values()]).toEqual(['right', 'right']);
});
