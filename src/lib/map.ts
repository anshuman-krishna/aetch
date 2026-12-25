/** A mercator map on which one unit is a degree of longitude. The coastline in public/ is on it. */

export interface Spot {
  latitude: number;
  longitude: number;
}

export interface Pin extends Spot {
  name: string;
  count: number;
}

const rad = Math.PI / 180;

export const onMap = ({ latitude, longitude }: Spot) => ({
  x: longitude,
  y: -Math.log(Math.tan(Math.PI / 4 + (latitude * rad) / 2)) / rad,
});

/** Finds "38.71, -9.13" in what somebody typed, or in a link they copied from another map. */
export function readSpot(text: string): Spot | null {
  const found = /(-?\d{1,2}\.\d+)\s*[,/ ]\s*(-?\d{1,3}\.\d+)/.exec(text);
  if (!found) return null;
  const [latitude, longitude] = [Number(found[1]), Number(found[2])];
  return Math.abs(latitude) <= 85 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export const writeSpot = ({ latitude, longitude }: Spot) =>
  `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The piece of the map with every pin on it and some room to spare, `ratio` times as wide as high. */
export function frame(spots: Spot[], ratio: number, least = 50): Frame {
  const at = spots.length ? spots.map(onMap) : [{ x: 0, y: -30 }];
  const [left, right] = [Math.min(...at.map((p) => p.x)), Math.max(...at.map((p) => p.x))];
  const [top, bottom] = [Math.min(...at.map((p) => p.y)), Math.max(...at.map((p) => p.y))];
  const width = Math.max(least, (right - left) * 1.3, (bottom - top) * 1.5 * ratio);
  const height = width / ratio;
  return { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height };
}

/**
 * Which pins get their name written next to them, and on which side: the busiest first, as long as
 * there is room. Names stay left of `edge`.
 */
export function named(pins: Pin[], size: number, edge = Infinity): Map<Pin, 'left' | 'right'> {
  const taken: { x: number; y: number; width: number }[] = [];
  const shown = new Map<Pin, 'left' | 'right'>();
  for (const pin of pins.toSorted((a, b) => b.count - a.count)) {
    const at = onMap(pin);
    const width = (pin.name.length * 0.62 + 1.2) * size;
    const side = at.x + width > edge ? 'left' : 'right';
    const { x, y } = { x: side === 'left' ? at.x - width : at.x, y: at.y };
    const clash = taken.some(
      (other) =>
        Math.abs(other.y - y) < size * 1.3 && x < other.x + other.width && other.x < x + width,
    );
    if (clash) continue;
    taken.push({ x, y, width });
    shown.set(pin, side);
  }
  return shown;
}
