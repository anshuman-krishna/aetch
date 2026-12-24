import { ellipseLength, type Limb, type Point } from './limb';

/** Things most people have within reach whose size is the same everywhere, in millimetres. */
export const known = {
  card: { label: 'Bank card, long side', mm: 85.6 },
  cardShort: { label: 'Bank card, short side', mm: 53.98 },
  euro: { label: '1 euro coin', mm: 23.25 },
  euro2: { label: '2 euro coin', mm: 25.75 },
  quarter: { label: 'US quarter', mm: 24.26 },
  pound: { label: '1 pound coin', mm: 23.43 },
  dollarAu: { label: 'Australian dollar coin', mm: 25 },
} as const;

export type Known = keyof typeof known;

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** From a line drawn over something of a known size. */
export function byLine(from: Point, to: Point, mm: number) {
  return mm / Math.max(1, apart(from, to));
}

/** From a tape measure put once round the middle of the limb. */
export function byTape(limb: Limb, mm: number) {
  return mm / (ellipseLength(1, Math.max(0.04, limb.roundness)) * limb.radii[1]);
}

/** How far round the middle of the limb is, in millimetres. */
export function tape(limb: Limb) {
  return ellipseLength(1, Math.max(0.04, limb.roundness)) * limb.radii[1] * limb.mmPerPx;
}

/** Until somebody measures: the usual width of that part of the body, across the photo. */
export function guess(limb: Limb, usualWidth: number) {
  return usualWidth / (limb.radii[1] * 2);
}
