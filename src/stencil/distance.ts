/** Further than any two pixels are apart, squared. */
const FAR = 1e12;

/** Felzenszwalb and Huttenlocher's one-dimensional pass: the lower envelope of parabolas. */
function pass(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const p = v[k];
      s = (f[q] + q * q - (f[p] + p * p)) / (2 * (q - p));
    } while (s <= z[k] && k-- > 0);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}

/**
 * For every pixel that is on, how far it is to the nearest one that is off, in pixels. What lies
 * outside the picture counts as off, unless `open` says it goes on for ever.
 */
export function distanceInside(on: Uint8Array, width: number, height: number, open = false) {
  // one more pixel all round stands for the outside
  const w = width + 2;
  const h = height + 2;
  const squares = new Float64Array(w * h).fill(open ? FAR : 0);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) squares[(y + 1) * w + x + 1] = on[y * width + x] ? FAR : 0;

  const n = Math.max(w, h);
  const line = new Float64Array(n);
  const done = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) line[y] = squares[y * w + x];
    pass(line, h, done, v, z);
    for (let y = 0; y < h; y++) squares[y * w + x] = done[y];
  }
  const out = new Float32Array(width * height);
  for (let y = 1; y <= height; y++) {
    line.set(squares.subarray(y * w, y * w + w));
    pass(line, w, done, v, z);
    for (let x = 1; x <= width; x++) out[(y - 1) * width + x - 1] = Math.sqrt(done[x]);
  }
  return out;
}
