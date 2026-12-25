import {
  addDays,
  clockTime,
  dayIn,
  instantOf,
  minutesIn,
  readClockTime,
  weekdayOf,
} from '@/lib/clock';

const at = (day: string, time: string, zone: string) =>
  instantOf(day, readClockTime(time)!, zone).toISOString();

describe('the instant a clock shows a time', () => {
  test.each([
    ['2026-07-14', '10:00', 'Europe/Lisbon', '2026-07-14T09:00:00.000Z'],
    ['2026-12-28', '10:00', 'Europe/Lisbon', '2026-12-28T10:00:00.000Z'],
    ['2026-12-28', '10:00', 'America/New_York', '2026-12-28T15:00:00.000Z'],
    // a quarter to six hours ahead, all year
    ['2026-12-28', '10:00', 'Asia/Kathmandu', '2026-12-28T04:15:00.000Z'],
    ['2026-12-28', '24:00', 'Asia/Kathmandu', '2026-12-28T18:15:00.000Z'],
    ['2026-12-28', '00:00', 'UTC', '2026-12-28T00:00:00.000Z'],
  ])('%s %s in %s', (day, time, zone, utc) => expect(at(day, time, zone)).toBe(utc));

  test.each([
    // clocks go from 02:00 to 03:00
    ['2026-03-29', '01:59', 'Europe/Berlin', '2026-03-29T00:59:00.000Z'],
    ['2026-03-29', '02:30', 'Europe/Berlin', '2026-03-29T01:30:00.000Z'],
    ['2026-03-29', '03:00', 'Europe/Berlin', '2026-03-29T01:00:00.000Z'],
    // midnight itself is skipped
    ['2026-09-06', '00:00', 'America/Santiago', '2026-09-06T04:00:00.000Z'],
    // half an hour, not a whole one
    ['2026-10-04', '02:15', 'Australia/Lord_Howe', '2026-10-03T15:45:00.000Z'],
  ])('skipped when they go forward: %s %s in %s', (day, time, zone, utc) =>
    expect(at(day, time, zone)).toBe(utc),
  );

  test.each([
    ['2026-10-25', '02:30', 'Europe/Berlin', '2026-10-25T00:30:00.000Z'],
    ['2026-11-01', '01:30', 'America/New_York', '2026-11-01T05:30:00.000Z'],
    ['2026-04-05', '01:45', 'Australia/Lord_Howe', '2026-04-04T14:45:00.000Z'],
  ])('the first of two when they go back: %s %s in %s', (day, time, zone, utc) =>
    expect(at(day, time, zone)).toBe(utc),
  );

  test('shows the same time when read back, on every day of the year', () => {
    for (const zone of ['Europe/Lisbon', 'America/New_York', 'Australia/Lord_Howe'])
      for (let day = '2026-01-01'; day < '2027-01-01'; day = addDays(day, 1)) {
        const noon = instantOf(day, 720, zone);
        expect([dayIn(noon, zone), minutesIn(noon, zone)]).toEqual([day, 720]);
      }
  });
});

test('a day depends on where you are', () => {
  const now = new Date('2026-12-31T23:30:00Z');
  expect(dayIn(now, 'America/New_York')).toBe('2026-12-31');
  expect(dayIn(now, 'Asia/Kathmandu')).toBe('2027-01-01');
  expect(weekdayOf('2026-12-31')).toBe(4);
  expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
});

test('times are written with two digits and read back', () => {
  expect([0, 605, 1440].map(clockTime)).toEqual(['00:00', '10:05', '24:00']);
  expect(['10:05', '24:00'].map(readClockTime)).toEqual([605, 1440]);
  expect(['24:01', '9:00', '10:60', ''].map(readClockTime)).toEqual([null, null, null, null]);
});
