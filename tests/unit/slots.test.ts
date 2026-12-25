import { instantOf, minutesIn } from '@/lib/clock';
import { freeSlots, isFree } from '@/lib/slots';

const everyDay = (opens: number, closes: number) =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens, closes }));

const ask = {
  hours: everyDay(600, 1080),
  zone: 'Europe/Lisbon',
  daysOff: [],
  busy: [],
  minutes: 120,
  earliest: new Date(0),
  latest: new Date('2030-01-01T00:00Z'),
  from: '2026-12-28',
  days: 1,
};

const times = (over: Partial<Parameters<typeof freeSlots>[0]> = {}) =>
  freeSlots({ ...ask, ...over }).map(({ starts }) =>
    starts.map((at) => minutesIn(at, over.zone ?? ask.zone) / 60),
  );

test('starts every half hour, and the last one still ends before closing time', () => {
  const [day] = times();
  expect([day.length, day[0], day[1], day.at(-1)]).toEqual([13, 10, 10.5, 16]);
  expect(times({ minutes: 480 })).toEqual([[10]]);
  expect(times({ minutes: 510 })).toEqual([[]]);
});

test('closed on days without hours and on days off, first and last included', () => {
  const week = {
    hours: [{ weekday: 1, opens: 600, closes: 720 }],
    days: 21,
    daysOff: [{ from: '2026-12-30', to: '2027-01-04' }],
  };
  const open = freeSlots({ ...ask, ...week }).filter(({ starts }) => starts.length);
  expect(open.map(({ day }) => day)).toEqual(['2026-12-28', '2027-01-11']);
});

test('keeps clear of what is booked, but may touch it', () => {
  const busy = [
    { startsAt: instantOf(ask.from, 720, ask.zone), endsAt: instantOf(ask.from, 840, ask.zone) },
  ];
  // two hours before noon fit exactly, and so does whatever starts at two
  expect(times({ busy })).toEqual([[10, 14, 14.5, 15, 15.5, 16]]);
});

test('respects the notice an artist wants, and how far ahead people may ask', () => {
  const earliest = instantOf(ask.from, 14 * 60 + 10, ask.zone);
  expect(times({ earliest })).toEqual([[14.5, 15, 15.5, 16]]);
  expect(times({ latest: earliest })).toEqual([[10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14]]);
});

describe('on the day the clocks change', () => {
  // open from midnight to six, over the change
  const night = { hours: everyDay(0, 360), minutes: 60 };

  test.each([
    ['Europe/Berlin', '2026-03-29', 5],
    ['Europe/Berlin', '2026-10-25', 7],
    ['America/New_York', '2026-03-08', 5],
    ['America/New_York', '2026-11-01', 7],
    ['Australia/Lord_Howe', '2026-10-04', 5.5],
    ['Australia/Lord_Howe', '2026-04-05', 6.5],
    ['Asia/Kathmandu', '2026-03-29', 6],
  ])('%s, %s has %d real hours', (zone, from, hours) => {
    const [{ starts }] = freeSlots({ ...ask, ...night, zone, from });
    expect((starts.at(-1)!.getTime() - starts[0].getTime()) / 3_600_000 + 1).toBe(hours);
    const gaps = starts.slice(1).map((at, i) => at.getTime() - starts[i].getTime());
    expect(new Set(gaps)).toEqual(new Set([1_800_000]));
  });

  test('ten in the morning stays ten in the morning', () => {
    const over = { zone: 'Europe/Lisbon', from: '2026-03-28', days: 3, minutes: 480 };
    expect(freeSlots({ ...ask, ...over }).map(({ starts }) => starts[0].toISOString())).toEqual([
      '2026-03-28T10:00:00.000Z',
      '2026-03-29T09:00:00.000Z',
      '2026-03-30T09:00:00.000Z',
    ]);
  });
});

test('only times that are offered count as free', () => {
  const free = (time: number, over = {}) =>
    isFree(instantOf(ask.from, time, ask.zone), { ...ask, ...over });
  expect(free(600)).toBe(true);
  expect(free(615)).toBe(false);
  expect(free(570)).toBe(false);
  expect(free(990)).toBe(false);
  expect(free(600, { earliest: instantOf(ask.from, 601, ask.zone) })).toBe(false);
  expect(free(600, { latest: instantOf(ask.from, 599, ask.zone) })).toBe(false);
  expect(free(600, { daysOff: [{ from: ask.from, to: ask.from }] })).toBe(false);
});
