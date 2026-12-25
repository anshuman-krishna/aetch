import { addDays, dayIn, instantOf, MINUTE, weekdayOf, type Day } from './clock';

export interface Hours {
  weekday: number;
  opens: number;
  closes: number;
}

export interface Span {
  startsAt: Date;
  endsAt: Date;
}

interface Ask {
  /** the week as the artist's own clock shows it */
  hours: Hours[];
  zone: string;
  /** first and last day off, both included */
  daysOff: { from: Day; to: Day }[];
  busy: Span[];
  minutes: number;
  /** nothing starts before or after these */
  earliest: Date;
  latest: Date;
  from: Day;
  days: number;
}

const STEP = 30;

/**
 * Every moment an artist could start something that takes `minutes`, day by day on their clock.
 * Opening and closing time are read off that clock, but the work in between is measured in real
 * minutes, so on the day the clocks change nobody gets an hour too many or too few.
 */
export function freeSlots(ask: Ask): { day: Day; starts: Date[] }[] {
  const length = ask.minutes * MINUTE;
  return Array.from({ length: ask.days }, (_, i) => {
    const day = addDays(ask.from, i);
    const open = ask.hours.find((hours) => hours.weekday === weekdayOf(day));
    const away = ask.daysOff.some(({ from, to }) => from <= day && day <= to);
    if (!open || away) return { day, starts: [] };

    const starts: Date[] = [];
    const last = instantOf(day, open.closes, ask.zone).getTime() - length;
    for (let at = instantOf(day, open.opens, ask.zone).getTime(); at <= last; at += STEP * MINUTE) {
      const taken = ask.busy.some(
        ({ startsAt, endsAt }) => startsAt.getTime() < at + length && at < endsAt.getTime(),
      );
      if (at >= ask.earliest.getTime() && at <= ask.latest.getTime() && !taken)
        starts.push(new Date(at));
    }
    return { day, starts };
  });
}

/** True when `at` is one of the times that would have been offered. */
export const isFree = (at: Date, ask: Omit<Ask, 'from' | 'days'>) =>
  freeSlots({ ...ask, from: dayIn(at, ask.zone), days: 1 })[0].starts.some(
    (start) => start.getTime() === at.getTime(),
  );
