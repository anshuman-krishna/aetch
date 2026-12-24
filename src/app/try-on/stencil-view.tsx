'use client';

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { download } from '@/lib/pixels';
import { lineWork, type Pixels } from '@/stencil/lines';
import { papers, plan, toPdf, type Paper } from '@/stencil/pdf';
import { scaled, toPath, toSvgFile, trace, type Outline } from '@/stencil/trace';
import { trim } from '@/tryon/ink';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Select } from '@/ui/select';
import { Range } from './range';
import { cm, readDrawing, type Drawing } from './shared';

interface Props {
  drawing: Drawing;
  /** how wide it is for its height, once the paper round it is gone */
  ratio: number;
  /** the width on the skin, in millimetres */
  width: number;
  onWidth: (width: number) => void;
  onBack: () => void;
}

/** What goes on the skin before the needle does: lines only, at real size, the other way round. */
export function StencilView({ drawing, ratio, width, onWidth, onBack }: Props) {
  const [pixels, setPixels] = useState<Pixels>();
  const [trouble, setTrouble] = useState('');
  const [mirrored, setMirrored] = useState(true);
  const [pen, setPen] = useState(0.4);
  const [dots, setDots] = useState(true);
  const [paper, setPaper] = useState<Paper>('a4');
  const [outlines, setOutlines] = useState<Outline[]>();

  // traced from the biggest copy there is: a printer shows more than a screen
  useEffect(() => {
    let current = true;
    readDrawing(drawing, 1600)
      .then((picture) => current && setPixels(trim(picture).pixels))
      .catch((err: Error) => current && setTrouble(err.message));
    return () => {
      current = false;
    };
  }, [drawing]);

  // finding the lines takes a moment, so it waits until the slider rests
  const wanted = useDeferredValue({ width, pen, dots });
  useEffect(() => {
    if (!pixels) return;
    let current = true;
    const timer = setTimeout(() => {
      const perMm = pixels.width / wanted.width;
      const mask = lineWork(pixels, {
        pen: Math.max(1.2, wanted.pen * perMm),
        widest: Math.max(3, 2 * perMm),
        specks: wanted.dots ? 2 : perMm * perMm * 1.4,
      });
      if (current) setOutlines(scaled(trace(mask), 1 / perMm));
    }, 120);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [pixels, wanted.width, wanted.pen, wanted.dots]);

  const height = width / ratio;
  const ready = useMemo(
    () => outlines && (mirrored ? scaled(outlines, 1, wanted.width) : outlines),
    [outlines, mirrored, wanted.width],
  );
  const d = useMemo(() => ready && toPath(ready), [ready]);
  const layout = plan(width, height, paper);

  const save = async (kind: 'pdf' | 'svg') => {
    if (!ready) return;
    const size = { width: wanted.width, height: wanted.width / ratio };
    const note = `${drawing.title}, ${Math.round(size.width)} x ${Math.round(size.height)} mm${mirrored ? ', mirrored' : ''}`;
    const file =
      kind === 'pdf'
        ? new Blob([(await toPdf(ready, size, { paper, note })) as BlobPart], {
            type: 'application/pdf',
          })
        : new Blob([toSvgFile(ready, size.width, size.height)], { type: 'image/svg+xml' });
    download(file, `${drawing.slug ?? 'my-drawing'}-stencil.${kind}`);
  };

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid place-items-center bg-wall p-4 sm:p-8 lg:min-h-[78vh]">
        <Papers layout={layout}>
          {d ? (
            <path
              d={d}
              fillRule="evenodd"
              className="fill-[#4a33b0]"
              transform={`scale(${width / wanted.width})`}
            />
          ) : null}
        </Papers>
      </div>
      <div className="grid content-start border-ink max-lg:border-t lg:border-l">
        <section className="grid gap-4 border-b border-ink p-4 sm:px-6">
          <h2 className="text-xl font-semibold">Stencil</h2>
          {trouble && (
            <p role="alert" className="text-red">
              {trouble}
            </p>
          )}
          <p>
            {mirrored
              ? 'Mirrored, because it is pressed onto the skin face down.'
              : 'The right way round, for tracing by hand.'}
          </p>
          <Range
            label="Width"
            says={`${cm(width)} by ${cm(height)} cm`}
            min={5}
            max={600}
            value={Math.round(width)}
            onChange={onWidth}
          />
          <Range
            label="Outline round solid black"
            says={`${pen.toFixed(1)} mm`}
            min={0.2}
            max={1.2}
            step={0.1}
            value={pen}
            onChange={setPen}
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mirrored}
              onChange={() => setMirrored(!mirrored)}
              className="size-5 accent-violet"
            />
            Mirrored
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={dots}
              onChange={() => setDots(!dots)}
              className="size-5 accent-violet"
            />
            Keep the small dots
          </label>
          <label className="grid gap-1.5">
            <span className="caps">Paper</span>
            <Select
              options={{ a4: papers.a4.label, letter: papers.letter.label }}
              value={paper}
              onChange={({ target }) => setPaper(target.value as Paper)}
            />
          </label>
        </section>
        <section className="grid gap-3 border-b border-ink p-4 sm:px-6">
          <Button look="solid" disabled={!ready} onClick={() => save('pdf')}>
            <Icon name="print" />
            {layout.sheets.length === 1
              ? 'Pdf to print'
              : `Pdf to print, ${layout.sheets.length} sheets`}
          </Button>
          <Button disabled={!ready} onClick={() => save('svg')}>
            <Icon name="download" />
            Svg
          </Button>
          <p className="text-sm text-soft">
            Print at 100 %, not &ldquo;fit to page&rdquo;. A ruler at the bottom of the sheet shows
            whether it came out right.
          </p>
          <Button look="plain" onClick={onBack} className="justify-self-start px-0!">
            Back to the skin
          </Button>
        </section>
      </div>
    </div>
  );
}

/** The sheets as they will come out of the printer, laid next to each other. */
function Papers({
  layout,
  children,
}: {
  layout: ReturnType<typeof plan>;
  children: React.ReactNode;
}) {
  const { width, height, columns, rows, sheets } = layout;
  const GAP = 8;
  const total = {
    width: columns * (width + GAP) - GAP,
    height: rows * (height + GAP) - GAP,
  };
  return (
    <svg
      viewBox={`-1 -1 ${total.width + 2} ${total.height + 2}`}
      role="img"
      aria-label={`The stencil on ${sheets.length === 1 ? 'one sheet' : `${sheets.length} sheets`}`}
      className="max-h-[74vh] w-full"
    >
      {sheets.map((sheet, i) => {
        const x = (i % columns) * (width + GAP);
        const y = Math.floor(i / columns) * (height + GAP);
        const clip = `sheet-${i}`;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect
              width={width}
              height={height}
              className="fill-white stroke-ink"
              strokeWidth={0.4}
            />
            <clipPath id={clip}>
              <rect x={sheet.left} y={sheet.top} width={sheet.width} height={sheet.height} />
            </clipPath>
            <g clipPath={`url(#${clip})`}>
              <g transform={`translate(${sheet.left - sheet.x} ${sheet.top - sheet.y})`}>
                {children}
              </g>
            </g>
            <path
              d={`M10 ${height - 15}h50${[0, 1, 2, 3, 4, 5].map((k) => `M${10 + k * 10} ${height - 15}v-2.5`).join('')}`}
              className="fill-none stroke-black"
              strokeWidth={0.4}
            />
          </g>
        );
      })}
    </svg>
  );
}
