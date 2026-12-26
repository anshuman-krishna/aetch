const DAY = 86_400_000;

export const daysAgo = (days: number) => new Date(Date.now() - days * DAY);

const say = (timeZone: string, options: Intl.DateTimeFormatOptions) => (at: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(at);

const time = { hour: '2-digit', minute: '2-digit' } as const;

export const sayTime = (at: Date, zone: string) => say(zone, time)(at);

/** How to write the year, which is only worth saying when it is not this one. */
export function yearIn(at: Date, zone: string): 'numeric' | undefined {
  const year = say(zone, { year: 'numeric' });
  return year(at) === year(new Date()) ? undefined : 'numeric';
}

/** Tuesday 29 December, or Friday 1 January 2027 when that is another year */
export const sayDay = (at: Date, zone: string) =>
  say(zone, { weekday: 'long', day: 'numeric', month: 'long', year: yearIn(at, zone) })(at).replace(
    ',',
    '',
  );

/** 29 Dec */
export const sayDayShort = (at: Date, zone = 'UTC') =>
  say(zone, { day: 'numeric', month: 'short' })(at);

/** How long ago in a few letters, and the date once that says more. */
export function ago(at: Date): string {
  const minutes = Math.floor((Date.now() - at.getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / 1440);
  if (days < 7) return days === 1 ? 'a day ago' : `${days} days ago`;
  return say('UTC', { day: 'numeric', month: 'long', year: yearIn(at, 'UTC') })(at);
}

/** 5 to 7 March 2027, or one day when it is only one */
export function sayDays(from: Date, to: Date, zone: string): string {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return format.formatRange(from, to).replace(/\s*–\s*/, ' to ');
}

/** Tuesday 29 December, 10:00 */
export const sayWhen = (at: Date, zone: string) => `${sayDay(at, zone)}, ${sayTime(at, zone)}`;

/** The part of a zone's name that people know: Europe/Lisbon is Lisbon. */
export const placeOf = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ');
