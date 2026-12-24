import type { Prisma } from '@prisma/client';

/**
 * Everybody and everything here is made up. Addresses end in .test, phone numbers come from the
 * ranges set aside for films, and the drawings are the house flash from src/flash-art.
 */

export const clients = [
  { username: 'ida', name: 'Ida Brandt', isAdmin: true, bio: 'Keeps the place tidy.' },
  {
    username: 'noor',
    name: 'Noor Haddad',
    taste: ['FINE_LINE', 'DOTWORK'],
    bio: 'Collecting small ones, left arm first.',
  },
  {
    username: 'felix',
    name: 'Felix Osei',
    taste: ['TRADITIONAL'],
    bio: 'Two swallows in, room for a ship.',
  },
  { username: 'sana', name: 'Sana Yilmaz', taste: ['BLACKWORK', 'GEOMETRIC'], bio: null },
  { username: 'otis', name: 'Otis Hale', taste: ['JAPANESE'], bio: 'Saving up for a sleeve.' },
  {
    username: 'lea',
    name: 'Léa Marchand',
    taste: ['WATERCOLOR', 'FINE_LINE'],
    bio: 'Botanist. It shows.',
  },
  { username: 'kiran', name: 'Kiran Rai', taste: ['TRIBAL', 'ABSTRACT'], bio: null },
] satisfies Omit<Prisma.UserCreateInput, 'email'>[];

type ArtistSeed = Omit<Prisma.ArtistCreateWithoutUserInput, 'slug'> & {
  username: string;
  hours: { create: { weekday: number; opens: number; closes: number }[] };
};

const week = (days: number[], opens: number, closes: number) => ({
  create: days.map((weekday) => ({ weekday, opens: opens * 60, closes: closes * 60 })),
});

export const artists: ArtistSeed[] = [
  {
    username: 'ines',
    name: 'Ines Valadares',
    bio: 'Bold lines, whip shading, colours that are still there in twenty years. I draw a new sheet every month and tattoo straight from it. Walk in with an idea and we will find the flash for it.',
    styles: ['TRADITIONAL', 'NEO_TRADITIONAL'],
    hourlyRate: 90,
    currency: 'EUR',
    city: 'Lisbon',
    country: 'Portugal',
    timeZone: 'Europe/Lisbon',
    instagram: 'ines.example',
    verified: true,
    hours: week([2, 3, 4, 5, 6], 11, 19),
  },
  {
    username: 'rui',
    name: 'Rui Telles',
    bio: 'Koi, waves and lotus, laid out for the body and not for the paper. Bigger pieces take a few sittings, and I would rather plan the whole arm at once.',
    styles: ['JAPANESE'],
    hourlyRate: 110,
    currency: 'EUR',
    city: 'Lisbon',
    country: 'Portugal',
    timeZone: 'Europe/Lisbon',
    verified: true,
    hours: week([1, 2, 3, 4, 5], 10, 18),
  },
  {
    username: 'tomas',
    name: 'Tomas Reuter',
    bio: 'Black, and then more black. Insects, bones, night things. Everything on my wall is drawn from specimens in a drawer I inherited.',
    styles: ['BLACKWORK', 'DOTWORK'],
    hourlyRate: 120,
    currency: 'EUR',
    city: 'Berlin',
    country: 'Germany',
    timeZone: 'Europe/Berlin',
    website: 'https://nachtfalter.example',
    verified: true,
    hours: week([3, 4, 5, 6], 12, 20),
  },
  {
    username: 'alma',
    name: 'Alma Lindqvist',
    bio: 'Dots and rulers. I work slowly, so bring something to read.',
    styles: ['DOTWORK', 'GEOMETRIC'],
    hourlyRate: 115,
    currency: 'EUR',
    city: 'Berlin',
    country: 'Germany',
    timeZone: 'Europe/Berlin',
    hours: week([1, 2, 3, 4], 10, 17),
  },
  {
    username: 'june',
    name: 'June Okafor',
    bio: 'Harbour flash. Anchors, lights, horseshoes, all the things sailors put on so they would come home.',
    styles: ['TRADITIONAL'],
    hourlyRate: 180,
    currency: 'USD',
    city: 'New York',
    country: 'United States',
    timeZone: 'America/New_York',
    instagram: 'june.example',
    verified: true,
    hours: week([2, 3, 4, 5, 6], 12, 20),
  },
  {
    username: 'mateo',
    name: 'Mateo Quiroz',
    bio: 'Single needle. Whales, planets and other things too big to see all at once.',
    styles: ['FINE_LINE', 'DOTWORK', 'REALISM'],
    hourlyRate: 200,
    currency: 'USD',
    city: 'New York',
    country: 'United States',
    timeZone: 'America/New_York',
    hours: week([1, 2, 4, 5], 11, 19),
  },
  {
    username: 'wren',
    name: 'Wren Halloran',
    bio: 'Plants from my own garden, bees from the neighbour. Fine line, sometimes with a wash of colour that ignores the lines on purpose.',
    styles: ['FINE_LINE', 'MINIMALIST', 'WATERCOLOR'],
    hourlyRate: 190,
    currency: 'AUD',
    city: 'Melbourne',
    country: 'Australia',
    timeZone: 'Australia/Melbourne',
    verified: true,
    hours: week([3, 4, 5, 6, 0], 10, 17),
  },
  {
    username: 'pema',
    name: 'Pema Tamang',
    bio: 'Bands, brush rings and mountains. Kathmandu most of the year, guest spots in Berlin when it rains here.',
    styles: ['TRIBAL', 'ABSTRACT', 'BIOMECHANICAL'],
    hourlyRate: 5000,
    currency: 'NPR',
    city: 'Kathmandu',
    country: 'Nepal',
    timeZone: 'Asia/Kathmandu',
    hours: week([0, 1, 2, 3, 4], 9, 17),
  },
];

type ShopSeed = Omit<Prisma.ShopCreateWithoutOwnerInput, 'slug' | 'members'> & {
  owner: string;
  team: [username: string, role: 'RESIDENT' | 'GUEST' | 'APPRENTICE', accepted?: false][];
};

export const shops: ShopSeed[] = [
  {
    owner: 'ines',
    name: 'Agulha & Filhos',
    description:
      'Two chairs and a very old cash register, halfway up the hill. Flash on every wall, coffee on the counter.',
    street: 'Rua da Agulha 12',
    city: 'Lisbon',
    country: 'Portugal',
    postcode: '1100-000',
    latitude: 38.714,
    longitude: -9.133,
    website: 'https://agulha.example',
    verified: true,
    team: [
      ['ines', 'RESIDENT'],
      ['rui', 'RESIDENT'],
    ],
  },
  {
    owner: 'tomas',
    name: 'Studio Nachtfalter',
    description:
      'Black walls, good lamps. By appointment, with one guest chair for people passing through.',
    street: 'Falterweg 7, back yard',
    city: 'Berlin',
    country: 'Germany',
    postcode: '10999',
    latitude: 52.497,
    longitude: 13.43,
    phone: '+49 30 23125 014',
    website: 'https://nachtfalter.example',
    verified: true,
    team: [
      ['tomas', 'RESIDENT'],
      ['alma', 'RESIDENT'],
      ['pema', 'GUEST'],
    ],
  },
  {
    owner: 'june',
    name: 'Low Tide Tattooing',
    description: 'By the water. Walk-ins on Saturdays until the lights go out.',
    street: '1 Pier Road',
    city: 'New York',
    region: 'NY',
    country: 'United States',
    postcode: '11231',
    latitude: 40.677,
    longitude: -74.012,
    phone: '+1 718 555 0142',
    verified: true,
    team: [
      ['june', 'RESIDENT'],
      ['mateo', 'RESIDENT'],
      ['wren', 'GUEST', false],
    ],
  },
  {
    owner: 'wren',
    name: 'Ninth Plate',
    description: 'One room, one artist, a lot of plants.',
    street: '9 Plate Lane',
    city: 'Melbourne',
    region: 'VIC',
    country: 'Australia',
    postcode: '3068',
    latitude: -37.783,
    longitude: 144.985,
    phone: '+61 3 5550 0109',
    team: [['wren', 'RESIDENT']],
  },
];
