/** A calendar day without a time or a place, like 2026-03-29. */
export type Day = string;

export const MINUTE = 60_000;
const DAY = 1440 * MINUTE;

const formats = new Map<string, Intl.DateTimeFormat>();

function formatIn(zone: string) {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formats.set(zone, format);
  }
  return format;
}

/** What a clock on the wall in `zone` shows at an instant, written down as if it were utc. */
function wallClock(at: number, zone: string): number {
  const parts = formatIn(zone).formatToParts(at);
  const [year, month, day, hour, minute, second] = (
    ['year', 'month', 'day', 'hour', 'minute', 'second'] as const
  ).map((type) => Number(parts.find((part) => part.type === type)!.value));
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

/**
 * The instant at which a clock in `zone` shows this day and this many minutes after midnight. When
 * the clocks go back and a time comes twice, the first one counts. When they go forward and it is
 * skipped, it moves on by as much as the clock does: half past two becomes half past three.
 */
export function instantOf(day: Day, minutes: number, zone: string): Date {
  const shown = Date.parse(`${day}T00:00Z`) + minutes * MINUTE;
  const [before, after] = [shown - DAY, shown + DAY].map((at) => shown + at - wallClock(at, zone));
  const fits = [before, after].sort((a, b) => a - b).find((at) => wallClock(at, zone) === shown);
  return new Date(fits ?? before);
}

export const dayIn = (at: Date, zone: string): Day =>
  new Date(wallClock(at.getTime(), zone)).toISOString().slice(0, 10);

/** Minutes after midnight on the wall in `zone`. */
export const minutesIn = (at: Date, zone: string) =>
  (((wallClock(at.getTime(), zone) % DAY) + DAY) % DAY) / MINUTE;

export const addDays = (day: Day, days: number): Day =>
  new Date(Date.parse(`${day}T00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** 0 is sunday. */
export const weekdayOf = (day: Day) => new Date(`${day}T00:00Z`).getUTCDay();

/** 600 is 10:00. The end of the day is written 24:00. */
export const clockTime = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');

export function readClockTime(text: string): number | null {
  const found = /^(\d{2}):(\d{2})$/.exec(text);
  if (!found) return null;
  const minutes = Number(found[1]) * 60 + Number(found[2]);
  return Number(found[2]) < 60 && minutes <= 1440 ? minutes : null;
}
