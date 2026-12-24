import type { Palette, Placement, Style } from '@prisma/client';

/** What the years do to a tattoo. Rules of thumb from the trade, not a forecast. */
export interface Look {
  /** how far the ink has crept outwards, in millimetres */
  spread: number;
  /** what black still lets through of red, green and blue: it goes grey, and a little blue */
  black: [number, number, number];
  /** how much of its colour a colour has lost, 0 to 1 */
  dull: number;
}

// skin that rubs, bends or sees the sun loses ink sooner
const places: Partial<Record<Placement, number>> = {
  FINGER: 1.6,
  HAND: 1.4,
  FOOT: 1.4,
  WRIST: 1.2,
  ANKLE: 1.2,
  BEHIND_EAR: 1.2,
  NECK: 1.15,
  RIBS: 1.05,
  FOREARM: 0.95,
  SHOULDER: 0.95,
  THIGH: 0.92,
  BACK: 0.9,
};

// thin and pale work goes first, bold work holds
const kinds: Partial<Record<Style, number>> = {
  FINE_LINE: 1.6,
  MINIMALIST: 1.5,
  WATERCOLOR: 1.4,
  REALISM: 1.1,
  JAPANESE: 0.75,
  TRADITIONAL: 0.7,
  BLACKWORK: 0.7,
  TRIBAL: 0.7,
};

const inks: Record<Palette, number> = { COLOUR: 1.2, ACCENT: 1.05, BLACK: 0.9 };

export interface Tattoo {
  placement?: Placement | null;
  styles?: Style[];
  palette?: Palette;
}

export function pace({ placement, styles = [], palette = 'BLACK' }: Tattoo): number {
  const known = styles.map((style) => kinds[style] ?? 1);
  const kind = known.length ? Math.max(...known) : 1;
  return ((placement && places[placement]) ?? 1) * kind * inks[palette];
}

export function after(years: number, tattoo: Tattoo): Look {
  // most of it happens early on
  const worn = Math.log10(1 + years) * pace(tattoo);
  const grey = Math.min(0.42, 0.13 * worn);
  return {
    spread: 0.16 * worn,
    black: [0.04 + grey * 0.86, 0.045 + grey, 0.055 + grey * 1.08],
    dull: Math.min(0.7, 0.3 * worn),
  };
}

export function remarks(tattoo: Tattoo): string[] {
  const { placement, styles = [], palette } = tattoo;
  const said: string[] = [];
  if (styles.some((style) => (kinds[style] ?? 1) >= 1.5))
    said.push('Fine lines soften within two or three years.');
  if (palette === 'COLOUR') said.push('Colour fades before black does.');
  if (placement && (places[placement] ?? 1) > 1.1)
    said.push('This spot rubs or sees a lot of sun, so expect a touch-up.');
  if (pace(tattoo) > 1.3) said.push('Sunscreen matters more than usual with this one.');
  return said;
}
