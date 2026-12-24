/** Between the numbers in a picture (srgb, 0 to 255) and actual light (0 to 1). */

export const toLight = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

const FINE = 4096;
const table = Uint8Array.from({ length: FINE + 1 }, (_, i) => {
  const v = i / FINE;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});

export const fromLight = (light: number) =>
  table[light >= 1 ? FINE : light <= 0 ? 0 : (light * FINE + 0.5) | 0];
