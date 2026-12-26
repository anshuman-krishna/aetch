import type { Prisma } from '@prisma/client';

type Event = Omit<Prisma.EventCreateInput, 'slug' | 'startsAt' | 'endsAt'> & {
  /** days from today to the first one, and how many there are */
  inDays: number;
  days: number;
  opens: number;
  closes: number;
  going: string[];
  perhaps?: string[];
};

export const events: Event[] = [
  {
    name: 'Hafennadel',
    description:
      'Two halls by the water, sixty chairs, one very long queue for coffee. Most people bring flash and take walk-ins, so come early on the first day and bring cash.\n\nChildren are welcome until six.',
    venue: 'Schuppen 9',
    city: 'Hamburg',
    country: 'Germany',
    timeZone: 'Europe/Berlin',
    website: 'https://hafennadel.example',
    inDays: 40,
    days: 3,
    opens: 12,
    closes: 22,
    going: ['tomas', 'alma', 'felix'],
    perhaps: ['ines', 'lea'],
  },
  {
    name: 'Tinta Norte',
    description:
      'A small one. Twenty-five artists, all from the north of Portugal or friends of somebody who is.',
    venue: 'Armazém 21',
    city: 'Porto',
    country: 'Portugal',
    timeZone: 'Europe/Lisbon',
    website: 'https://tintanorte.example',
    inDays: 96,
    days: 2,
    opens: 11,
    closes: 20,
    going: ['ines', 'rui', 'sana', 'noor'],
    perhaps: ['otis'],
  },
  {
    name: 'Five Boroughs Flash Day',
    description:
      'One Saturday, one price, and only what hangs on the wall. The list opens at nine and is usually full by ten.',
    venue: 'Pier 40 Annex',
    city: 'New York',
    country: 'United States',
    timeZone: 'America/New_York',
    inDays: 19,
    days: 1,
    opens: 9,
    closes: 21,
    going: ['june', 'mateo', 'otis'],
  },
  {
    name: 'Handpoke Weekend',
    description: 'No machines in the building. Bring a cushion.',
    venue: 'Brunswick Mechanics Hall',
    city: 'Melbourne',
    country: 'Australia',
    timeZone: 'Australia/Melbourne',
    inDays: -52,
    days: 2,
    opens: 10,
    closes: 18,
    going: ['wren', 'kiran'],
  },
];
