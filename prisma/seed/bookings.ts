import type { BookingStatus, Placement } from '@prisma/client';

export interface BookingSeed {
  client: string;
  artist: string;
  /** a title from their wall, or nothing for an idea of the client's own */
  design?: string;
  idea: string;
  widthCm: number;
  placement: Placement;
  /** how many of the artist's working days from today, back when negative */
  day: number;
  /** hours after opening */
  after?: number;
  status: BookingStatus;
  price?: number;
  /** what the artist wrote with their answer */
  note?: string;
  review?: { rating: number; body: string };
}

export const bookings: BookingSeed[] = [
  {
    client: 'noor',
    artist: 'wren',
    design: 'Poppy with two buds',
    idea: 'On the inside, so I see it when I write. Is that a bad spot for something this thin?',
    widthCm: 7,
    placement: 'FOREARM',
    day: 5,
    after: 1,
    status: 'CONFIRMED',
    price: 340,
    note: 'Good spot, thin skin but it holds. Eat before you come, and no sun on it that week.',
  },
  {
    client: 'noor',
    artist: 'mateo',
    design: 'Ringed planet',
    idea: 'Small, behind the shoulder, with room for a second one later.',
    widthCm: 6,
    placement: 'SHOULDER',
    day: 8,
    status: 'REQUESTED',
  },
  {
    client: 'noor',
    artist: 'ines',
    design: 'Swallow heading home',
    idea: '',
    widthCm: 8,
    placement: 'UPPER_ARM',
    day: -22,
    status: 'COMPLETED',
    price: 210,
    review: {
      rating: 5,
      body: 'She moved the stencil three times until the wing followed the muscle. Healed flat, the blue is still blue.',
    },
  },
  {
    client: 'felix',
    artist: 'ines',
    design: 'Dagger, mostly polite',
    idea: 'Next to the two swallows. I can send a photo of how much room is left.',
    widthCm: 6,
    placement: 'FOREARM',
    day: 3,
    after: 2,
    status: 'REQUESTED',
  },
  {
    client: 'felix',
    artist: 'june',
    design: 'Anchor and rope',
    idea: 'For my grandfather, who was seasick his whole life.',
    widthCm: 9,
    placement: 'CALF',
    day: -9,
    status: 'COMPLETED',
    price: 480,
    review: {
      rating: 4,
      body: 'Ran an hour late, and then took all the time it needed. The rope is perfect.',
    },
  },
  {
    client: 'sana',
    artist: 'tomas',
    design: 'Emperor moth',
    idea: 'Centred between the shoulder blades. As big as you think it should be.',
    widthCm: 16,
    placement: 'BACK',
    day: 2,
    status: 'CONFIRMED',
    price: 950,
    note: 'We do 16 and not a centimetre less. Bring a pillow, you will be lying on your front.',
  },
  {
    client: 'sana',
    artist: 'tomas',
    idea: 'A cellar spider, legs all the way around the wrist, as thin as you dare.',
    widthCm: 7,
    placement: 'WRIST',
    day: 9,
    after: 3,
    status: 'REQUESTED',
  },
  {
    client: 'lea',
    artist: 'tomas',
    design: 'Specimen: stag beetle',
    idea: 'Lucanus cervus, but please count the antenna segments with me first.',
    widthCm: 8,
    placement: 'THIGH',
    day: -14,
    status: 'COMPLETED',
    price: 380,
    review: { rating: 5, body: 'We counted. He redrew them. What more is there to say.' },
  },
  {
    client: 'otis',
    artist: 'rui',
    design: 'Koi, going up',
    idea: 'First piece of what should be a sleeve by the time I can pay for it.',
    widthCm: 14,
    placement: 'HALF_SLEEVE',
    day: 6,
    status: 'CONFIRMED',
    price: 700,
    note: 'We plan the whole arm first, one hour, coffee is on me. Then the koi.',
  },
  {
    client: 'kiran',
    artist: 'pema',
    design: 'Thorn band',
    idea: 'All the way around, meeting on the inside.',
    widthCm: 30,
    placement: 'UPPER_ARM',
    day: 4,
    status: 'REQUESTED',
  },
  {
    client: 'kiran',
    artist: 'alma',
    design: 'Impossible triangle',
    idea: 'As small as it still works.',
    widthCm: 5,
    placement: 'ANKLE',
    day: -5,
    status: 'DECLINED',
    note: 'Under 7 cm the lines run together after a few years. Ask me again with a bit more skin.',
  },
];
