import type { Detail, Palette, Placement, Style } from '@prisma/client';

/**
 * How long a tattoo is likely to take. The curve goes through 1 hour for a piece of 5 by 5 cm, 3
 * for 11 by 11, 6 for 17 by 17 and 12 for 27 by 27. Skin that is hard to work on, colour and
 * detail make it slower. What the artist says always wins.
 */

const inks: Record<Palette, number> = { BLACK: 1, ACCENT: 1.15, COLOUR: 1.3 };

const work: Record<Detail, number> = { SIMPLE: 0.85, MODERATE: 1, DETAILED: 1.25, INTRICATE: 1.55 };

const places: Partial<Record<Placement, number>> = {
  RIBS: 1.25,
  CHEST: 1.15,
  NECK: 1.2,
  HAND: 1.2,
  FOOT: 1.2,
  FINGER: 1.3,
  BEHIND_EAR: 1.2,
  HALF_SLEEVE: 1.2,
  SLEEVE: 1.4,
};

const kinds: Partial<Record<Style, number>> = {
  REALISM: 1.25,
  JAPANESE: 1.2,
  BIOMECHANICAL: 1.2,
  WATERCOLOR: 1.1,
  NEO_TRADITIONAL: 1.1,
  CHICANO: 1.1,
  GEOMETRIC: 1.05,
};

export interface Job {
  widthCm: number;
  heightCm: number;
  palette?: Palette;
  detail?: Detail;
  placement?: Placement | null;
  styles?: Style[];
}

const halves = (hours: number) => Math.max(0.5, Math.round(hours * 2) / 2);

export function estimate(job: Job) {
  const { widthCm, heightCm, palette = 'BLACK', detail = 'MODERATE', placement, styles } = job;
  const area = Math.max(0.25, widthCm * heightCm);
  const slowest = Math.max(1, ...(styles ?? []).map((style) => kinds[style] ?? 1));
  const hours =
    0.0954 *
    area ** 0.73 *
    inks[palette] *
    work[detail] *
    ((placement && places[placement]) ?? 1) *
    slowest;
  return { hours: halves(hours), from: halves(hours * 0.8), to: halves(hours * 1.2) };
}

const LONGEST = 6;

/** How long to keep a chair free, at most a working day, and how often somebody has to come back. */
export function sitting(hours: number, dayHours = LONGEST) {
  const most = Math.min(LONGEST, dayHours);
  return { hours: Math.min(most, Math.max(1, halves(hours))), sittings: Math.ceil(hours / most) };
}

/** 90 minutes and up in half hours, the way people say it. */
export function inHours({ from, to }: { from: number; to: number }) {
  const say = (hours: number) => `${Math.floor(hours) || ''}${hours % 1 ? '½' : ''}`;
  if (from === to) return `${say(from)} ${from <= 1 ? 'hour' : 'hours'}`;
  return `${say(from)} to ${say(to)} ${to <= 1 ? 'hour' : 'hours'}`;
}
