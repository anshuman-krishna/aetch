import type { Outline } from './trace';

export const papers = {
  a4: { label: 'A4', width: 210, height: 297 },
  letter: { label: 'US Letter', width: 215.9, height: 279.4 },
} as const;

export type Paper = keyof typeof papers;

/** Printers leave the edge white. */
const MARGIN = 10;
/** The strip at the bottom with the check ruler and what it is. */
const FOOT = 16;
/** How much of the drawing two neighbouring sheets share, to line them up by. */
const OVERLAP = 10;

const PT = 72 / 25.4;

export interface Sheet {
  /** the part of the drawing on this sheet, in millimetres */
  x: number;
  y: number;
  width: number;
  height: number;
  /** where it sits, from the top left of the paper */
  left: number;
  top: number;
}

export interface Plan {
  width: number;
  height: number;
  columns: number;
  rows: number;
  sheets: Sheet[];
}

/** Lays a drawing on as few sheets as it takes, turning the paper if that helps. */
export function plan(width: number, height: number, paper: Paper): Plan {
  const { width: w, height: h } = papers[paper];
  const [upright, across] = [
    [w, h],
    [h, w],
  ].map(([pw, ph]) => {
    const room = { width: pw - 2 * MARGIN, height: ph - 2 * MARGIN - FOOT };
    const count = (size: number, fits: number) =>
      size <= fits ? 1 : Math.ceil((size - OVERLAP) / (fits - OVERLAP));
    const columns = count(width, room.width);
    const rows = count(height, room.height);
    const sheets = Array.from({ length: columns * rows }, (_, i): Sheet => {
      const x = (i % columns) * (room.width - OVERLAP);
      const y = Math.floor(i / columns) * (room.height - OVERLAP);
      const part = {
        width: Math.min(room.width, width - x),
        height: Math.min(room.height, height - y),
      };
      return {
        x,
        y,
        ...part,
        left: columns === 1 ? (pw - part.width) / 2 : MARGIN,
        top: rows === 1 ? MARGIN + (room.height - part.height) / 2 : MARGIN,
      };
    });
    return { width: pw, height: ph, columns, rows, sheets };
  });
  return across.sheets.length < upright.sheets.length ? across : upright;
}

const n = (v: number) => String(Math.round(v * 100) / 100);

/** Helvetica in a pdf only knows latin letters; anything else becomes a question mark. */
const text = (words: string) =>
  words.replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/[\\()]/g, '\\$&');

const bytes = (words: string) => Uint8Array.from(words, (c) => c.charCodeAt(0));

async function squeeze(content: string): Promise<Uint8Array> {
  const stream = new Blob([bytes(content) as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function drawSheet(outlines: Outline[], layout: Plan, index: number, note: string) {
  const { height, columns, sheets } = layout;
  const sheet = sheets[index];
  // from here on everything is in millimetres from the top left of the paper
  const out = [`${PT.toFixed(6)} 0 0 ${(-PT).toFixed(6)} 0 ${(height * PT).toFixed(4)} cm`];
  out.push('q', `${n(sheet.left)} ${n(sheet.top)} ${n(sheet.width)} ${n(sheet.height)} re W n`);
  const [dx, dy] = [sheet.left - sheet.x, sheet.top - sheet.y];
  const reach = { right: sheet.x + sheet.width, bottom: sheet.y + sheet.height };
  let any = false;
  for (const outline of outlines) {
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < outline.length; i += 2) {
      left = Math.min(left, outline[i]);
      right = Math.max(right, outline[i]);
      top = Math.min(top, outline[i + 1]);
      bottom = Math.max(bottom, outline[i + 1]);
    }
    if (left > reach.right || right < sheet.x || top > reach.bottom || bottom < sheet.y) continue;
    any = true;
    for (let i = 0; i < outline.length; i += 2)
      out.push(`${n(outline[i] + dx)} ${n(outline[i + 1] + dy)} ${i ? 'l' : 'm'}`);
    out.push('h');
  }
  if (any) out.push('0 g f*');
  out.push('Q');

  // corners to line the sheets up by, or to cut along
  const [l, t] = [sheet.left, sheet.top];
  const [r, b] = [l + sheet.width, t + sheet.height];
  out.push('0.55 G 0.15 w');
  for (const [x, y, sx, sy] of [
    [l, t, 1, 1],
    [r, t, -1, 1],
    [l, b, 1, -1],
    [r, b, -1, -1],
  ])
    out.push(`${n(x)} ${n(y + 4 * sy)} m ${n(x)} ${n(y)} l ${n(x + 4 * sx)} ${n(y)} l S`);

  const line = height - MARGIN - 5;
  out.push('0 G 0.25 w', `${n(MARGIN)} ${n(line)} m ${n(MARGIN + 50)} ${n(line)} l S`);
  for (let cm = 0; cm <= 5; cm++)
    out.push(`${n(MARGIN + cm * 10)} ${n(line)} m ${n(MARGIN + cm * 10)} ${n(line - 2.5)} l S`);

  const name =
    sheets.length > 1
      ? `Sheet ${String.fromCharCode(65 + Math.floor(index / columns))}${(index % columns) + 1} of ${sheets.length}. `
      : '';
  const say = (x: number, y: number, size: number, words: string) =>
    out.push(`BT /F ${size} Tf 1 0 0 -1 ${n(x)} ${n(y)} Tm (${text(words)}) Tj ET`);
  say(MARGIN + 54, line - 1.6, 3, name + note);
  say(
    MARGIN + 54,
    line + 2,
    3,
    'The line on the left is 50 mm. If it is not, print at 100 %, not "fit to page".',
  );
  say(MARGIN, line + 3.6, 2.4, '50 mm');
  return out.join('\n');
}

/** The stencil as a file that prints at its real size. Outlines are in millimetres. */
export async function toPdf(
  outlines: Outline[],
  size: { width: number; height: number },
  { paper, note }: { paper: Paper; note: string },
): Promise<Uint8Array> {
  const layout = plan(size.width, size.height, paper);
  const box = `[0 0 ${n(layout.width * PT)} ${n(layout.height * PT)}]`;
  const kids = layout.sheets.map((_, i) => `${4 + i * 2} 0 R`).join(' ');

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: Uint8Array) => {
    parts.push(part);
    length += part.length;
  };
  const object = (body: string, stream?: Uint8Array) => {
    offsets.push(length);
    add(bytes(`${offsets.length} 0 obj\n${body}\n`));
    if (stream) {
      add(bytes('stream\n'));
      add(stream);
      add(bytes('\nendstream\n'));
    }
    add(bytes('endobj\n'));
  };

  add(bytes('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'));
  object('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>');
  object(`<< /Type /Pages /Kids [${kids}] /Count ${layout.sheets.length} >>`);
  object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  for (let i = 0; i < layout.sheets.length; i++) {
    const content = await squeeze(drawSheet(outlines, layout, i, note));
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox ${box} /Resources << /Font << /F 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    );
    object(`<< /Filter /FlateDecode /Length ${content.length} >>`, content);
  }
  const table = offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('');
  const total = offsets.length + 1;
  const start = length;
  add(
    bytes(
      `xref\n0 ${total}\n0000000000 65535 f \n${table}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
    ),
  );

  const file = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}
