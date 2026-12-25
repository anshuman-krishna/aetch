interface ThreadSeed {
  between: [string, string];
  /** hours ago, the oldest first */
  said: [who: string, hours: number, body: string][];
  /** who has not read what came after their own last words */
  waiting?: string;
}

export const threads: ThreadSeed[] = [
  {
    between: ['noor', 'wren'],
    said: [
      ['noor', 75, 'Is seven centimetres enough for both buds?'],
      ['wren', 73, 'For two buds, yes. For a third one I would want eight.'],
      ['noor', 72.5, 'Two is plenty. Do I need to shave my arm?'],
      ['wren', 19, 'Leave it, I do that. Just wear a sleeve that goes up without a fight.'],
    ],
    waiting: 'noor',
  },
  {
    between: ['felix', 'ines'],
    said: [
      [
        'felix',
        30,
        'About the dagger: between the swallow and my wrist there are nine centimetres.',
      ],
      ['ines', 27, 'Then it points at your hand. Is that what you want?'],
      ['felix', 3, 'Does it look rude?'],
      ['felix', 2.8, 'My aunt says it looks rude.'],
    ],
    waiting: 'ines',
  },
  {
    between: ['sana', 'tomas'],
    said: [
      ['sana', 26, 'Two days until the moth. Is there anything I should not do tomorrow?'],
      ['tomas', 25, 'No sun, no sauna, no wine. And tell your back that it is going to be a moth.'],
      ['sana', 24.7, 'I have told it.'],
    ],
  },
  {
    between: ['otis', 'rui'],
    said: [
      ['otis', 200, 'Can I pay for the sleeve in parts?'],
      ['rui', 198, 'You pay per sitting. Nobody pays for a whole arm at once.'],
      ['otis', 197, 'Good. Then I can afford the first koi.'],
    ],
  },
  {
    between: ['kiran', 'alma'],
    said: [
      ['kiran', 96, 'What if the triangle goes on my calf instead, at eight?'],
      ['alma', 90, 'Eight works. Ask for a day when you know one.'],
    ],
  },
];
