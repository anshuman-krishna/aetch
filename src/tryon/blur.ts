/** Blurs in place: two passes of a sliding average each way, close enough to a gaussian. */
export function blur(
  data: Float32Array,
  width: number,
  height: number,
  radius: number,
  channels = 1,
) {
  const r = Math.round(radius);
  if (r < 1) return data;
  const line = new Float32Array(Math.max(width, height));
  for (let pass = 0; pass < 2; pass++)
    for (let c = 0; c < channels; c++) {
      for (let y = 0; y < height; y++)
        slide(data, y * width * channels + c, channels, width, r, line);
      for (let x = 0; x < width; x++)
        slide(data, x * channels + c, width * channels, height, r, line);
    }
  return data;
}

function slide(
  data: Float32Array,
  start: number,
  step: number,
  length: number,
  r: number,
  line: Float32Array,
) {
  // beyond the ends the first and last value go on
  const first = data[start];
  const last = data[start + (length - 1) * step];
  let sum = first * r;
  for (let i = 0; i < r; i++) sum += i < length ? data[start + i * step] : last;
  for (let i = 0; i < length; i++) {
    sum += i + r < length ? data[start + (i + r) * step] : last;
    line[i] = sum;
    sum -= i - r > 0 ? data[start + (i - r) * step] : first;
  }
  const share = 1 / (2 * r + 1);
  for (let i = 0; i < length; i++) data[start + i * step] = line[i] * share;
}
