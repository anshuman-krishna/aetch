import { inflateSync } from 'node:zlib';
import type { Mask } from '@/stencil/lines';
import { papers, plan, toPdf } from '@/stencil/pdf';
import { scaled, toPath, toSvgFile, trace, type Outline } from '@/stencil/trace';

function mask(width: number, height: number, on: (x: number, y: number) => boolean): Mask {
  const cells = Uint8Array.from({ length: width * height }, (_, i) =>
    on(i % width, Math.floor(i / width)) ? 1 : 0,
  );
  return { width, height, on: cells };
}
const area = (outline: Outline) => {
  let twice = 0;
  for (let i = 0; i < outline.length; i += 2) {
    const j = (i + 2) % outline.length;
    twice += outline[i] * outline[j + 1] - outline[j] * outline[i + 1];
  }
  return Math.abs(twice / 2);
};
const disc = (cx: number, cy: number, r: number) => (x: number, y: number) =>
  (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r;

describe('tracing', () => {
  test('a disc comes out round, in the right place, and smoother than its pixels', () => {
    const [circle, ...rest] = trace(mask(100, 80, disc(50, 40, 20)));
    expect(rest).toEqual([]);
    for (let i = 0; i < circle.length; i += 2)
      expect(Math.abs(Math.hypot(circle[i] - 50, circle[i + 1] - 40) - 20)).toBeLessThan(0.6);
    expect(area(circle)).toBeGreaterThan(Math.PI * 400 * 0.97);
    expect(area(circle)).toBeLessThan(Math.PI * 400 * 1.04);
    expect(circle.length / 2).toBeLessThan(60);
  });

  test('a ring has an outside and a hole', () => {
    const ring = trace(mask(100, 100, (x, y) => disc(50, 50, 30)(x, y) && !disc(50, 50, 20)(x, y)));
    expect(ring).toHaveLength(2);
    const [big, small] = ring.map(area).sort((a, b) => b - a);
    expect(big / small).toBeCloseTo(2.25, 0);
  });

  test('a line one pixel wide does not get lost', () => {
    const found = trace(mask(60, 20, (_, y) => y === 10));
    expect(found.length).toBeGreaterThan(0);
  });

  test('what touches the edge of the picture still closes', () => {
    const [all] = trace(mask(30, 20, () => true));
    expect(area(all)).toBeGreaterThan(570);
    expect(Math.min(...all)).toBeGreaterThan(-0.6);
  });

  test('corners that only just touch are not joined up wrongly', () => {
    const boxes = trace(mask(40, 40, (x, y) => x < 20 === y < 20));
    const total = boxes.reduce((sum, box) => sum + area(box), 0);
    expect(total).toBeGreaterThan(700);
    expect(total).toBeLessThan(900);
  });

  test('nothing in, nothing out', () => {
    expect(trace(mask(20, 20, () => false))).toEqual([]);
  });
});

test('mirroring turns it round without moving it', () => {
  const [shape] = scaled([Float32Array.from([0, 0, 10, 0, 0, 5])], 2, 40);
  expect([...shape]).toEqual([40, 0, 20, 0, 40, 10]);
  expect(toPath([shape])).toBe('M40 0L20 0L40 10Z');
  expect(toSvgFile([shape], 40, 12.5)).toContain(
    'width="40mm" height="12.5mm" viewBox="0 0 40 12.5"',
  );
});

describe('laying it out on paper', () => {
  test('something small gets one sheet, in the middle', () => {
    const { sheets, width } = plan(60, 90, 'a4');
    expect(sheets).toHaveLength(1);
    expect(sheets[0].left + 30).toBeCloseTo(width / 2, 6);
  });

  test('something wide turns the paper before it takes a second sheet', () => {
    expect(plan(250, 80, 'a4')).toMatchObject({ width: 297, height: 210, columns: 1, rows: 1 });
    expect(plan(80, 250, 'a4')).toMatchObject({ width: 210, height: 297, columns: 1, rows: 1 });
  });

  test.each(['a4', 'letter'] as const)('something big is spread over %s without a gap', (paper) => {
    for (const [width, height] of [
      [400, 300],
      [250, 600],
      [191, 262],
    ]) {
      const { sheets, columns, rows, ...page } = plan(width, height, paper);
      expect(sheets).toHaveLength(columns * rows);
      const last = sheets.at(-1)!;
      expect(last.x + last.width).toBeCloseTo(width, 6);
      expect(last.y + last.height).toBeCloseTo(height, 6);
      for (const sheet of sheets) {
        expect(sheet.width).toBeGreaterThan(0);
        expect(sheet.left + sheet.width).toBeLessThanOrEqual(page.width - 9.99);
        expect(sheet.top + sheet.height).toBeLessThanOrEqual(page.height - 25.99);
        const right = sheets.find((s) => s.y === sheet.y && s.x > sheet.x);
        if (right) expect(sheet.x + sheet.width - right.x).toBeCloseTo(10, 6);
      }
    }
  });
});

describe('the pdf', () => {
  const read = async (width: number, height: number, note = 'Rose (small), 60 x 40 mm') => {
    const square = Float32Array.from([0, 0, width, 0, width, height, 0, height]);
    const file = Buffer.from(await toPdf([square], { width, height }, { paper: 'a4', note }));
    const raw = file.toString('latin1');
    const pages = [...raw.matchAll(/\/Length (\d+) >>\nstream\n/g)].map((m) => {
      const from = m.index + m[0].length;
      return inflateSync(file.subarray(from, from + Number(m[1]))).toString('latin1');
    });
    return { raw, pages };
  };

  test('says where each of its parts is', async () => {
    const { raw } = await read(60, 40);
    expect(raw.startsWith('%PDF-1.4')).toBe(true);
    const start = Number(raw.match(/startxref\n(\d+)/)![1]);
    expect(raw.slice(start, start + 4)).toBe('xref');
    const offsets = [...raw.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    offsets.forEach((at, i) =>
      expect(raw.slice(at, at + 8)).toMatch(new RegExp(`^${i + 1} 0 obj`)),
    );
    expect(offsets).toHaveLength(5);
  });

  test('is on real a4, and 60 mm are 60 mm', async () => {
    const { raw, pages } = await read(60, 40);
    const [, w, h] = raw.match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!;
    expect(Number(w) / 72).toBeCloseTo(papers.a4.width / 25.4, 3);
    expect(Number(h) / 72).toBeCloseTo(papers.a4.height / 25.4, 3);
    const scale = Number(pages[0].match(/^([\d.]+) 0 0/)![1]);
    const xs = [...pages[0].matchAll(/^([\d.]+) [\d.]+ [ml]$/gm)].map((m) => Number(m[1]));
    expect(((Math.max(...xs) - Math.min(...xs)) * scale) / 72).toBeCloseTo(60 / 25.4, 3);
  });

  test('has one page for each sheet, and says which is which', async () => {
    const { raw, pages } = await read(400, 300);
    expect(raw).toContain(`/Count ${pages.length}`);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]).toContain(`Sheet A1 of ${pages.length}`);
  });

  test('a title cannot break out of its brackets', async () => {
    const { pages } = await read(60, 40, 'a) Tj (b\\ \u{1f339}');
    expect(pages[0]).toContain('(a\\) Tj \\(b\\\\ ??) Tj');
  });
});
