import type { Finished } from './finished';

interface PostSeed {
  author: string;
  /** days ago */
  days: number;
  caption: string;
  tags?: string[];
  /** a drawing on somebody's wall, by title */
  design?: string;
  /** a photo of that drawing on somebody, or else the drawing itself */
  photo?: Omit<Finished, 'of' | 'title'>;
  alt?: string;
  link?: { url: string; title: string };
  comments?: [who: string, body: string][];
}

export const posts: PostSeed[] = [
  {
    author: 'ines',
    days: 1.2,
    caption: 'New on the wall. The key is included, the locksmith is not.',
    tags: ['flash', 'traditional'],
    design: 'Locked heart, key included',
    alt: 'A red heart with a keyhole and a small key hanging from it',
  },
  {
    author: 'felix',
    days: 2.4,
    caption:
      'For my grandfather, who was seasick his whole life. He would have laughed, and then asked what it cost.',
    tags: ['traditional', 'anchor', 'calf'],
    design: 'Anchor and rope',
    photo: { shape: 'leg', tone: 4, widthCm: 9, angle: 0.1, turn: 5 },
    alt: 'An anchor with a rope wound around it, on a dark brown calf',
    comments: [
      ['june', 'I ran late and I am still sorry. Worth the rope, though.'],
      ['otis', 'How long did it take?'],
      ['felix', 'Long enough to hear everything about her boat.'],
    ],
  },
  {
    author: 'noor',
    days: 4,
    caption:
      'Does anybody else wear things for weeks before asking? The same bee has been on the same wrist in my pictures since October and I still like it.\n\nThat is probably an answer.',
    comments: [
      ['wren', 'That is the answer. She is still free.'],
      ['lea', 'Three months with an olive branch here. Asked for it yesterday.'],
    ],
  },
  {
    author: 'tomas',
    days: 5.5,
    caption:
      'People keep asking which moth it is. This one: https://en.wikipedia.org/wiki/Saturnia_pavonia\n\nThe males find the females from kilometres away. I cannot find my keys.',
    tags: ['blackwork', 'moth'],
    design: 'Emperor moth',
    photo: { shape: 'leg', tone: 2, widthCm: 12, turn: -5 },
    alt: 'A black moth with four eye spots, wings open, on a calf',
    link: {
      url: 'https://en.wikipedia.org/wiki/Saturnia_pavonia',
      title: 'Saturnia pavonia - Wikipedia',
    },
    comments: [['sana', 'Two days until mine. Now I know its name as well.']],
  },
  {
    author: 'lea',
    days: 7,
    caption:
      'Lucanus cervus, three weeks in and finally not itchy. We did count the antenna segments.',
    tags: ['healed', 'blackwork', 'beetle'],
    design: 'Specimen: stag beetle',
    photo: { shape: 'leg', tone: 1, widthCm: 8, angle: -0.1, turn: 4 },
    alt: 'A stag beetle seen from above, in black, on a light leg',
    comments: [
      ['tomas', 'Ten. We counted twice.'],
      ['noor', 'So good. Did the thigh hurt?'],
      ['lea', 'Only the part of it that was thigh.'],
    ],
  },
  {
    author: 'mateo',
    days: 8.5,
    caption:
      'Big whales only this winter. I have done eleven small ones and they deserve the room.',
    comments: [
      ['otis', 'Define big.'],
      ['mateo', 'Bring your whole back.'],
    ],
  },
  {
    author: 'pema',
    days: 10,
    caption:
      'One breath is supposed to be one line. We took three. Nobody can tell, and now you know.',
    tags: ['brush', 'circle'],
    design: 'One breath',
    photo: { shape: 'arm', tone: 3, widthCm: 8.5 },
    alt: 'A circle painted with a single brush stroke, open at the top right, on a forearm',
  },
  {
    author: 'june',
    days: 12.5,
    caption: 'For a ferry captain. The light is on the side he sees when he sits down.',
    tags: ['harbour', 'traditional'],
    design: 'Lighthouse',
    photo: { shape: 'leg', tone: 5, widthCm: 9, angle: 0.15 },
    alt: 'A lighthouse on a rock with waves around it, on a dark brown calf',
    comments: [['felix', 'This one next. I have a whole other leg.']],
  },
  {
    author: 'sana',
    days: 14,
    caption: 'Question for people with something on their back: how did you sleep the first week?',
    tags: ['aftercare'],
    comments: [
      ['otis', 'On my front, badly.'],
      ['tomas', 'Old dark sheets, a clean shirt, and no dog in the bed.'],
      ['sana', 'The dog will take this personally.'],
    ],
  },
  {
    author: 'rui',
    days: 16,
    caption: 'A warm-up that turned into flash. I folded it first, to see how the wings sit.',
    tags: ['flash', 'crane'],
    design: 'Paper crane',
    alt: 'A folded paper crane in red and grey',
  },
  {
    author: 'pema',
    days: 19,
    caption: 'It meets at the back. He checked. Everybody checks.',
    tags: ['band', 'blackwork'],
    design: 'Thorn band',
    photo: { shape: 'arm', tone: 3, widthCm: 25 },
    alt: 'A black band of thorns around a forearm',
    comments: [['kiran', 'Mine next. I will check as well.']],
  },
  {
    author: 'otis',
    days: 25,
    caption: 'Sleeve fund: 41 %.',
    comments: [
      ['rui', 'The first koi is waiting.'],
      ['felix', 'Mine went into an anchor, so you are ahead.'],
    ],
  },
  {
    author: 'wren',
    days: 28,
    caption: 'Drawn from life. She did not hold still.',
    tags: ['flash', 'botanical', 'bee'],
    design: "The neighbour's bee",
    alt: 'A bee seen from above, in fine black lines',
  },
  {
    author: 'ida',
    days: 41,
    caption:
      'House rule, since somebody asked: put up what you like, as long as it is yours or you say whose it is.',
  },
];
