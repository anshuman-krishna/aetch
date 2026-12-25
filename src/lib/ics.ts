export interface Entry {
  uid: string;
  /** when it was written down */
  stamp: Date;
  startsAt: Date;
  endsAt: Date;
  title: string;
  notes?: string | null;
  place?: string | null;
  url: string;
  /** false while somebody still has to say yes */
  sure: boolean;
}

const utc = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** A bare carriage return would start a new line of the file, so every kind of break becomes \n. */
const text = (value: string) =>
  value.replace(/[\\;,]/g, '\\$&').replace(/\r\n|[\r\n\u2028\u2029]/g, '\\n');

/** Lines may be 75 bytes long and go on after a space. Never cut a character in half. */
function fold(line: string): string {
  const out: string[] = [];
  let part = '';
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 75) {
      out.push(part);
      part = ' ';
      size = 1;
    }
    part += char;
    size += bytes;
  }
  return [...out, part].join('\r\n');
}

/** A calendar file (rfc 5545) with one entry. Times are in utc, so no zone has to be described. */
export function calendar({ uid, stamp, startsAt, endsAt, title, notes, place, url, sure }: Entry) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//aetch//bookings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utc(stamp)}`,
    `DTSTART:${utc(startsAt)}`,
    `DTEND:${utc(endsAt)}`,
    `SUMMARY:${text(title)}`,
    notes && `DESCRIPTION:${text(notes)}`,
    place && `LOCATION:${text(place)}`,
    `URL:${url}`,
    `STATUS:${sure ? 'CONFIRMED' : 'TENTATIVE'}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .filter((line) => typeof line === 'string')
    .map(fold)
    .join('\r\n');
}
