import { calendar } from '@/lib/ics';

const entry = {
  uid: 'booking-1@example.test',
  stamp: new Date('2026-12-24T09:30:00.500Z'),
  startsAt: new Date('2027-03-29T09:00:00Z'),
  endsAt: new Date('2027-03-29T11:30:00Z'),
  title: 'Tattoo with Ines',
  url: 'https://example.test/bookings/1',
  sure: true,
};
const lines = (more: object = {}) => calendar({ ...entry, ...more }).split('\r\n');

test('times are written in utc, and every line ends the way calendars want it', () => {
  const all = lines();
  expect(all.slice(0, 1).concat(all.slice(-2))).toEqual(['BEGIN:VCALENDAR', 'END:VCALENDAR', '']);
  expect(all).toEqual(
    expect.arrayContaining([
      'DTSTAMP:20261224T093000Z',
      'DTSTART:20270329T090000Z',
      'DTEND:20270329T113000Z',
      'STATUS:CONFIRMED',
    ]),
  );
  expect(lines({ sure: false })).toContain('STATUS:TENTATIVE');
});

test('nothing somebody types can add a line of its own', () => {
  const nasty = 'a rose\r\nATTACH:https://bad.test\rURL:x\nX:1\u2028Y:2, or; two\\';
  const file = lines({ title: nasty, notes: nasty, place: nasty });
  expect(file.filter((line) => /^(ATTACH|X|Y)\b/.test(line))).toEqual([]);
  expect(file.filter((line) => line.startsWith('URL:'))).toEqual([`URL:${entry.url}`]);
  expect(calendar({ ...entry, title: 'a, b; c\\d' })).toContain('SUMMARY:a\\, b\\; c\\\\d');
});

test('long lines are folded at 75 bytes without cutting a character in half', () => {
  const notes = 'ação e coração, 刺青 🌹 '.repeat(12);
  const file = calendar({ ...entry, notes });
  for (const line of file.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  const unfolded = file.replace(/\r\n /g, '');
  expect(unfolded).toContain(`DESCRIPTION:${notes.replaceAll(',', '\\,')}`);
  expect(file).not.toContain('\ufffd');
});
