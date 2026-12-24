'use client';

import type { Placement } from '@prisma/client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { send } from '@/lib/api';
import { download, readPicture, toBlob } from '@/lib/pixels';
import type { Pixels } from '@/stencil/lines';
import { after } from '@/tryon/age';
import { compose, readyInk, resize } from '@/tryon/compose';
import { sizes, trim, type Ink } from '@/tryon/ink';
import { Skin, type Limb } from '@/tryon/limb';
import { readSurface, type Surface } from '@/tryon/paint';
import { rescale, start, type Placed } from '@/tryon/placing';
import { practice, practiceLimb, tones, type Shape } from '@/tryon/practice';
import { byLine, byTape, guess, tape } from '@/tryon/ruler';
import { Button, ButtonLink } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { useSend } from '@/ui/use-send';
import { DrawingPanel } from './drawing-panel';
import { FitPanel } from './fit-panel';
import { readDrawing, type Drawing, type Thumb } from './shared';
import { SkinPanel, type Mode } from './skin-panel';
import { Stage, type Line } from './stage';
import { StencilView } from './stencil-view';

/** Everything about the skin that is on the table right now. */
interface Table {
  surface: Surface;
  limb: Limb;
  shape: Shape | null;
  /** the photo itself, kept for a full-size copy at the end */
  file?: Blob;
}

const usual: Record<Shape, Placement> = { arm: 'FOREARM', leg: 'CALF', back: 'BACK' };
const shapeFor = (placement?: Placement | null): Shape =>
  placement && ['THIGH', 'CALF', 'ANKLE', 'FOOT'].includes(placement)
    ? 'leg'
    : placement && ['CHEST', 'BACK', 'RIBS', 'HIP', 'SHOULDER'].includes(placement)
      ? 'back'
      : 'arm';

/** Across, in millimetres: an arm in a photo is about this wide until somebody measures it. */
const USUAL_WIDTH = 84;
const LEFT_BEHIND = 'try-on';

const small = () => window.matchMedia('(max-width: 48rem)').matches;

export function TryOn({
  drawing: given,
  thumbs,
  signedIn,
  stencil,
}: {
  drawing: Drawing;
  thumbs: Thumb[];
  signedIn: boolean;
  stencil: boolean;
}) {
  const router = useRouter();
  const [own, setOwn] = useState<Drawing>();
  const drawing = own ?? given;
  const [art, setArt] = useState<{ src: string; list: Ink[] }>();
  const [table, setTable] = useState<Table>();
  const [tone, setTone] = useState(1);
  const [placed, setPlaced] = useState<Placed>();
  const [placement, setPlacement] = useState<Placement | null>(given.placement ?? null);
  const [years, setYears] = useState(0);
  const [mode, setMode] = useState<Mode>('place');
  const [measured, setMeasured] = useState<'guess' | 'line' | 'tape'>('guess');
  const [line, setLine] = useState<Line>([
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  const [printing, setPrinting] = useState(stencil);
  const [trouble, setTrouble] = useState('');
  const { busy, error, run } = useSend();
  const [kept, setKept] = useState(false);

  // --- the drawing
  useEffect(() => {
    let current = true;
    readDrawing(drawing, small() ? 900 : 1200)
      .then((pixels) => {
        if (current) setArt({ src: drawing.src, list: sizes(trim(pixels).ink) });
      })
      .catch((err: Error) => current && setTrouble(err.message));
    return () => {
      current = false;
    };
  }, [drawing]);

  function pickOwn(file: File) {
    setTrouble('');
    setOwn({ title: 'Your drawing', src: `${file.name} ${file.lastModified}`, file });
  }
  // choosing one from the wall puts the own one away
  const [last, setLast] = useState(given.src);
  if (given.src !== last) {
    setLast(given.src);
    setOwn(undefined);
  }

  // --- the skin
  const showPractice = useCallback((shape: Shape, withTone: number) => {
    const [width, height] = small() ? [800, 880] : [1320, 1100];
    const limb = practiceLimb(shape, width, height);
    setTable({
      surface: readSurface(practice(shape, tones[withTone], width, height)),
      limb,
      shape,
    });
    setMode('place');
  }, []);
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    // painting an arm takes a moment, so the page gets to show itself first
    setTimeout(() => {
      const found = pickUp();
      if (!found) return showPractice(shapeFor(given.placement), 1);
      showPhoto(found.photo, found).catch((err: Error) => setTrouble(err.message));
    });
  });

  async function showPhoto(file: Blob, before?: LeftBehind) {
    setTrouble('');
    const photo = await readPicture(file, small() ? 1000 : 1280);
    const { width: w, height: h } = photo;
    const limb: Limb = before?.limb ?? {
      from: { x: w * 0.5, y: h * 0.06 },
      bend: { x: w * 0.5, y: h * 0.5 },
      to: { x: w * 0.5, y: h * 0.94 },
      radii: [w * 0.2, w * 0.18, w * 0.14],
      roundness: 0.85,
      tilt: 0,
      mmPerPx: 1,
    };
    if (!before) limb.mmPerPx = guess(limb, USUAL_WIDTH);
    setTable({ surface: readSurface(photo), limb, shape: null, file });
    setPlaced(before?.placed);
    setYears(before?.years ?? 0);
    setMeasured(before?.measured ?? 'guess');
    setLine([
      { x: w * 0.3, y: h * 0.8 },
      { x: w * 0.7, y: h * 0.8 },
    ]);
    setMode(before ? 'place' : 'outline');
  }

  // --- where one sits on the other
  const skin = useMemo(() => table && new Skin(table.limb), [table]);
  const ratio = art ? art.list[0].width / art.list[0].height : 1;
  // a new drawing or another limb: start in the middle, and bands go all the way round
  const [sitting, setSitting] = useState('');
  const pair = `${art?.src} ${table?.shape ?? 'photo'}`;
  if (skin && art && (sitting !== pair || !placed)) {
    setSitting(pair);
    const fresh = start(skin, ratio);
    const least = (drawing.minWidthCm ?? 0) * 10;
    const band = ratio >= 3 && skin.limb.roundness > 0.35;
    if (!placed || sitting)
      setPlaced({ ...fresh, width: band ? tape(skin.limb) : Math.max(fresh.width, least) });
  }

  const look = useMemo(
    () => after(years, { placement, styles: drawing.styles, palette: drawing.palette }),
    [years, placement, drawing],
  );
  const width = placed?.width;
  const mmPerPx = table?.limb.mmPerPx;
  const ink = useMemo(
    () => (art && width && mmPerPx ? readyInk(art.list, width, mmPerPx, look) : null),
    [art, width, mmPerPx, look],
  );

  function measure(next: number, how: 'line' | 'tape') {
    if (!table || !placed) return;
    const changed = rescale(table.limb, placed, next);
    setTable({ ...table, limb: changed.limb });
    setPlaced(changed.placed);
    setMeasured(how);
  }

  /** The finished picture, from the photo as it was taken and not from the smaller copy on screen. */
  async function finish(longest: number): Promise<Pixels> {
    const { surface, limb, file } = table!;
    if (!file) return compose(surface, art!.list, limb, placed!, look);
    const photo = await readPicture(file, longest);
    const factor = photo.width / surface.photo.width;
    return compose(readSurface(photo), art!.list, resize(limb, factor), placed!, look);
  }

  const save = () =>
    run(async () =>
      download(await toBlob(await finish(2600)), `${drawing.slug ?? 'my-drawing'}-on-me.jpg`),
    );

  async function keep() {
    if (!table || !placed || !art) return;
    if (!signedIn) {
      await run(() => leaveBehind({ table, placed, years, measured }));
      return router.push(
        `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`,
      );
    }
    const done = await run(async () => {
      const body = new FormData();
      body.set(
        'fields',
        JSON.stringify({
          designId: drawing.designId ?? null,
          widthCm: Math.round(placed.width) / 10,
          placement,
        }),
      );
      body.set('file', await toBlob(await finish(1600)));
      await send('/api/try-ons', body);
    });
    setKept(!!done);
  }

  const ready = table && skin && placed;
  if (printing && art && placed)
    return (
      <StencilView
        drawing={drawing}
        ratio={ratio}
        width={placed.width}
        onWidth={(next) => setPlaced({ ...placed, width: next })}
        onBack={() => setPrinting(false)}
      />
    );

  return (
    <div
      className="grid lg:grid-cols-[minmax(0,1fr)_24rem]"
      onPaste={({ clipboardData }) => {
        const file = [...clipboardData.files].find(({ type }) => type.startsWith('image/'));
        if (file) pickOwn(file);
      }}
    >
      <div
        data-stage
        className="bg-wall max-lg:sticky max-lg:top-0 max-lg:z-[5] max-lg:border-b max-lg:border-ink"
      >
        <div
          className="mx-auto w-full lg:sticky lg:top-0 lg:max-w-[calc((100vh_-_13rem)*var(--shape))] max-lg:max-w-[calc(50vh*var(--shape))]"
          style={
            {
              '--shape': table ? table.surface.photo.width / table.surface.photo.height : 0.8,
            } as React.CSSProperties
          }
        >
          {ready ? (
            <Stage
              {...{ surface: table.surface, limb: table.limb, ink, look, placed, mode, line }}
              title={drawing.title}
              onPlaced={setPlaced}
              onLimb={(limb) => setTable({ ...table, limb })}
              onLine={setLine}
            />
          ) : (
            <p className="grid aspect-[4/5] place-items-center text-black" role="status">
              {trouble || 'Getting the arm ready'}
            </p>
          )}
        </div>
      </div>

      <div className="grid content-start border-ink lg:border-l">
        {trouble && ready && (
          <p role="alert" className="border-b border-ink p-4 text-red sm:px-6">
            {trouble}
          </p>
        )}
        <DrawingPanel drawing={drawing} thumbs={thumbs} onOwn={pickOwn} />
        {ready && (
          <>
            <SkinPanel
              {...{ tone, mode, placement, measured, limb: table.limb, shape: table.shape }}
              onShape={(shape) => {
                showPractice(shape, tone);
                setPlacement(usual[shape]);
              }}
              onTone={(next) => {
                setTone(next);
                showPractice(table.shape!, next);
              }}
              onPhoto={(file) => showPhoto(file).catch((err: Error) => setTrouble(err.message))}
              onMode={setMode}
              onLimb={(limb) => setTable({ ...table, limb })}
              onLength={(mm) => measure(byLine(...line, mm), 'line')}
              onTape={(mm) => measure(byTape(table.limb, mm), 'tape')}
              onPlacement={setPlacement}
            />
            <FitPanel
              {...{ skin, drawing, ratio, placed, placement, years }}
              onPlaced={setPlaced}
              onYears={setYears}
            />
            <section className="grid gap-3 p-4 sm:px-6">
              <div className="flex flex-wrap gap-2">
                <Button look="solid" onClick={keep} disabled={busy}>
                  {signedIn ? 'Keep it' : 'Sign in to keep it'}
                </Button>
                <Button onClick={save} disabled={busy}>
                  <Icon name="download" />
                  Download
                </Button>
                <Button onClick={() => setPrinting(true)}>
                  <Icon name="print" />
                  Print the stencil
                </Button>
              </div>
              <p role="status" className="text-sm text-soft">
                {error ? (
                  <span className="text-red">{error}</span>
                ) : kept ? (
                  <>
                    Kept. Only you can see it, under{' '}
                    <ButtonLink
                      href="/try-on/kept"
                      look="plain"
                      className="min-h-0! px-0! text-violet underline"
                    >
                      what you tried on
                    </ButtonLink>
                    .
                  </>
                ) : (
                  'Keeping it sends the finished picture to your account. Nothing else ever leaves this page.'
                )}
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

// --- signing in on the way: what was on the table waits in this tab

interface LeftBehind {
  photo: Blob;
  limb: Limb;
  placed: Placed;
  years: number;
  measured: 'guess' | 'line' | 'tape';
}

async function leaveBehind({
  table,
  placed,
  years,
  measured,
}: Omit<LeftBehind, 'photo' | 'limb'> & { table: Table }) {
  if (!table.file) return;
  const small = await toBlob(table.surface.photo);
  const photo = await new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.readAsDataURL(small);
  });
  try {
    sessionStorage.setItem(
      LEFT_BEHIND,
      JSON.stringify({ photo, limb: table.limb, placed, years, measured }),
    );
  } catch {
    // no room for it: they pick the photo again
  }
}

function pickUp(): LeftBehind | null {
  const text = sessionStorage.getItem(LEFT_BEHIND);
  sessionStorage.removeItem(LEFT_BEHIND);
  if (!text) return null;
  const { photo, ...rest } = JSON.parse(text);
  const [, data] = photo.split(',');
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return { ...rest, photo: new Blob([bytes], { type: 'image/jpeg' }) };
}
