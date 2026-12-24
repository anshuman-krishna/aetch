/**
 * An arm or a leg as seen in a photo: a tube along a bent line, thicker in places. Positions on
 * the photo are pixels; positions on the skin are millimetres.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Limb {
  /** the ends of the line down the middle, and the point it bends towards */
  from: Point;
  bend: Point;
  to: Point;
  /** half the width at the start, the middle and the end, in pixels */
  radii: [number, number, number];
  /** how deep it is for its width: 1 is a tube, 0 is as flat as a back */
  roundness: number;
  /** how far it points towards the camera, in degrees */
  tilt: number;
  mmPerPx: number;
}

/**
 * A place on the skin: millimetres along the limb, and the angle round it. 0 faces the camera and
 * more of it goes to the right of a limb that points down, so nothing on the skin is mirrored.
 */
export interface Spot {
  along: number;
  angle: number;
}

const HALF_PI = Math.PI / 2;
const STEPS = 128;
/** the line may be followed this far past its ends */
const PAST = 0.35;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A list of numbers that only goes up, read at any point and backwards too. */
class Table {
  constructor(
    private readonly start: number,
    private readonly step: number,
    private readonly values: Float64Array,
  ) {}

  static sum(start: number, end: number, steps: number, speed: (x: number) => number) {
    const step = (end - start) / steps;
    const values = new Float64Array(steps + 1);
    for (let i = 1; i <= steps; i++)
      values[i] = values[i - 1] + speed(start + (i - 0.5) * step) * step;
    return new Table(start, step, values);
  }

  at(x: number): number {
    const f = (x - this.start) / this.step;
    const i = Math.max(0, Math.min(this.values.length - 2, Math.floor(f)));
    return lerp(this.values[i], this.values[i + 1], f - i);
  }

  find(value: number): number {
    let low = 0;
    let high = this.values.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.values[middle] <= value) low = middle;
      else high = middle;
    }
    const span = this.values[high] - this.values[low] || 1e-9;
    return this.start + (low + (value - this.values[low]) / span) * this.step;
  }
}

/** The parts of a limb that are worth working out once and not for every point. */
export class Skin {
  private readonly along: Table;
  private readonly around: Table;
  private readonly zero: number;
  private readonly lean: number;
  private readonly depth: number;

  constructor(readonly limb: Limb) {
    this.lean = (limb.tilt * Math.PI) / 180;
    // a true zero would leave nothing to stand on at the edge
    this.depth = Math.max(0.04, limb.roundness);
    const perPx = limb.mmPerPx / Math.cos(this.lean);
    this.along = Table.sum(-PAST, 1 + PAST, STEPS, (s) => {
      const { x, y } = this.slope(s);
      return Math.hypot(x, y) * perPx;
    });
    this.zero = this.along.at(0);
    this.around = Table.sum(-Math.PI, Math.PI, STEPS * 2, (t) =>
      Math.hypot(Math.cos(t), this.depth * Math.sin(t)),
    );
  }

  private slope(s: number): Point {
    const { from, bend, to } = this.limb;
    return {
      x: 2 * ((1 - s) * (bend.x - from.x) + s * (to.x - bend.x)),
      y: 2 * ((1 - s) * (bend.y - from.y) + s * (to.y - bend.y)),
    };
  }

  /** The middle line at s (0 to 1), with the way it is heading and half the width there. */
  spine(s: number) {
    const { from, bend, to, radii } = this.limb;
    const [a, b, c] = [(1 - s) ** 2, 2 * s * (1 - s), s ** 2];
    const { x, y } = this.slope(s);
    const long = Math.hypot(x, y) || 1;
    // the parabola through the three half widths
    const [first, middle, last] = radii;
    const radius =
      first * 2 * (s - 0.5) * (s - 1) - middle * 4 * s * (s - 1) + last * 2 * s * (s - 0.5);
    return {
      x: a * from.x + b * bend.x + c * to.x,
      y: a * from.y + b * bend.y + c * to.y,
      dx: x / long,
      dy: y / long,
      radius: Math.max(2, radius),
    };
  }

  /** How long the limb is, in millimetres. */
  get length() {
    return this.along.at(1) - this.zero;
  }

  /** Half the width at a place along the limb, in millimetres. */
  radiusMm(along: number) {
    return this.spine(this.along.find(along + this.zero)).radius * this.limb.mmPerPx;
  }

  /** From the front to an angle, following the skin, for a limb of half width 1. */
  arc(angle: number) {
    return this.around.at(angle) - this.around.at(0);
  }

  angleAt(arc: number) {
    return this.around.find(arc + this.around.at(0));
  }

  toPhoto({ along, angle }: Spot): Point {
    const p = this.spine(this.along.find(along + this.zero));
    const side = p.radius * Math.sin(angle);
    // a ring round a tilted limb looks like the rim of a cup
    const rim = p.radius * this.depth * (Math.cos(angle) - 1) * Math.sin(this.lean);
    return { x: p.x + p.dy * side + p.dx * rim, y: p.y - p.dx * side + p.dy * rim };
  }

  /** What part of the skin is under a point of the photo. Beside the limb it is the nearest edge. */
  toSkin(point: Point): Spot & { inside: boolean } {
    let { x, y } = point;
    let s = 0.5;
    let off = 0;
    let p = this.spine(s);
    for (let round = 0; round < 6; round++) {
      s = this.nearest(x, y);
      p = this.spine(s);
      off = ((point.x - p.x) * p.dy - (point.y - p.y) * p.dx) / p.radius;
      const angle = Math.asin(Math.max(-1, Math.min(1, off)));
      const rim = p.radius * this.depth * (Math.cos(angle) - 1) * Math.sin(this.lean);
      x = point.x - p.dx * rim;
      y = point.y - p.dy * rim;
      if (!this.lean) break;
    }
    return {
      along: this.along.at(s) - this.zero,
      angle: Math.asin(Math.max(-1, Math.min(1, off))),
      inside: Math.abs(off) <= 1 && s >= 0 && s <= 1,
    };
  }

  /** The place on the middle line closest to a point: a coarse look, then a few steps of Newton. */
  private nearest(x: number, y: number) {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i <= 24; i++) {
      const s = lerp(-PAST, 1 + PAST, i / 24);
      const p = this.spine(s);
      const far = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (far < least) [best, least] = [s, far];
    }
    const { from, bend, to } = this.limb;
    const curve = { x: 2 * (from.x - 2 * bend.x + to.x), y: 2 * (from.y - 2 * bend.y + to.y) };
    for (let i = 0; i < 5; i++) {
      const p = this.spine(best);
      const d = this.slope(best);
      const [ex, ey] = [p.x - x, p.y - y];
      const bottom = d.x * d.x + d.y * d.y + ex * curve.x + ey * curve.y;
      if (Math.abs(bottom) < 1e-9) break;
      best = Math.max(-PAST, Math.min(1 + PAST, best - (ex * d.x + ey * d.y) / bottom));
    }
    return best;
  }

  /** The visible half of a ring round the limb at s, for drawing the shape over the photo. */
  ring(s: number, points = 24): Point[] {
    const along = this.along.at(s) - this.zero;
    return Array.from({ length: points + 1 }, (_, i) =>
      this.toPhoto({ along, angle: lerp(-HALF_PI, HALF_PI, i / points) }),
    );
  }
}

/** Once round an ellipse with these half axes (Ramanujan). */
export function ellipseLength(a: number, b: number) {
  const h = ((a - b) / (a + b)) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}
