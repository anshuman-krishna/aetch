import { ago, placeOf, sayDay, sayWhen } from '@/lib/dates';

describe('saying when', () => {
  beforeAll(() => jest.useFakeTimers({ now: new Date('2026-12-24T12:00:00Z') }));
  afterAll(() => jest.useRealTimers());

  test('the day is the one on the clock where it happens', () => {
    const at = new Date('2026-12-28T23:30:00Z');
    expect(sayWhen(at, 'Europe/Lisbon')).toBe('Monday 28 December, 23:30');
    expect(sayWhen(at, 'Europe/Berlin')).toBe('Tuesday 29 December, 00:30');
  });

  test('the year is said when it is another one, there', () => {
    const at = new Date('2026-12-31T23:00:00Z');
    expect(sayDay(at, 'America/New_York')).toBe('Thursday 31 December');
    expect(sayDay(at, 'Australia/Melbourne')).toBe('Friday 1 January 2027');
  });

  test.each([
    ['2026-12-24T11:59:30Z', 'just now'],
    ['2026-12-24T12:00:05Z', 'just now'],
    ['2026-12-24T11:01:00Z', '59 min ago'],
    ['2026-12-24T11:00:00Z', '1 h ago'],
    ['2026-12-23T12:00:01Z', '23 h ago'],
    ['2026-12-23T12:00:00Z', 'a day ago'],
    ['2026-12-18T11:00:00Z', '6 days ago'],
    ['2026-12-17T12:00:00Z', '17 December'],
    ['2025-12-31T12:00:00Z', '31 December 2025'],
  ])('%s was %s', (at, said) => expect(ago(new Date(at))).toBe(said));

  test('a zone is called by its city', () => {
    expect(placeOf('America/New_York')).toBe('New York');
    expect(placeOf('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
  });
});
