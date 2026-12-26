'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { after } from '@/tryon/age';
import { readyInk } from '@/tryon/compose';
import { sizes, trim, type Ink } from '@/tryon/ink';
import { Skin, type Limb } from '@/tryon/limb';
import { readSurface, type Surface } from '@/tryon/paint';
import { start, type Placed } from '@/tryon/placing';
import { practice, practiceLimb, tones } from '@/tryon/practice';
import { ButtonLink } from '@/ui/button';
import { Range } from './try-on/range';
import { cm, readDrawing, type Drawing } from './try-on/shared';
import { Stage, type Line } from './try-on/stage';

const [WIDTH, HEIGHT] = [760, 860];
const nowhere: Line = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];
const nothing = () => {};

/** The try-on in small: one arm, a few drawings, and nothing to fill in first. */
export function Arm({ drawings, children }: { drawings: Drawing[]; children: ReactNode }) {
  const [drawing, setDrawing] = useState(drawings[0]);
  const [arm, setArm] = useState<{ surface: Surface; limb: Limb }>();
  const [art, setArt] = useState<{ drawing: Drawing; list: Ink[] }>();
  const [placed, setPlaced] = useState<Placed>();
  const [years, setYears] = useState(0);
  const [trouble, setTrouble] = useState('');

  useEffect(() => {
    // painting an arm takes a moment, so the page gets to show itself first
    const timer = setTimeout(() =>
      setArm({
        surface: readSurface(practice('arm', tones[1], WIDTH, HEIGHT)),
        limb: practiceLimb('arm', WIDTH, HEIGHT),
      }),
    );
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let current = true;
    readDrawing(drawing, 900)
      .then((pixels) => {
        if (!current) return;
        const list = sizes(trim(pixels).ink);
        setArt({ drawing, list });
        const skin = new Skin(practiceLimb('arm', WIDTH, HEIGHT));
        setPlaced(start(skin, list[0].width / list[0].height));
      })
      .catch((err: Error) => current && setTrouble(err.message));
    return () => {
      current = false;
    };
  }, [drawing]);

  // the one before stays on until the next one is there
  const worn = art?.drawing ?? drawing;
  const { placement, styles, palette } = worn;
  const look = useMemo(
    () => after(years, { placement, styles, palette }),
    [years, placement, styles, palette],
  );
  const width = placed?.width;
  const ink = useMemo(
    () => (art && arm && width ? readyInk(art.list, width, arm.limb.mmPerPx, look) : null),
    [art, arm, width, look],
  );

  return (
    <section className="grid border-b border-ink lg:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] lg:grid-rows-[1fr_auto]">
      <div className="p-4 sm:p-6">{children}</div>
      <figure className="border-ink max-lg:border-y lg:row-span-2 lg:border-l">
        {arm && placed ? (
          <Stage
            {...arm}
            {...{ ink, look, placed }}
            title={worn.title}
            mode="place"
            line={nowhere}
            onPlaced={setPlaced}
            onLimb={nothing}
            onLine={nothing}
          />
        ) : (
          <p
            role="status"
            className="grid place-items-center bg-wall"
            style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
          >
            {trouble || 'Getting the arm ready'}
          </p>
        )}
        <figcaption className="flex justify-between gap-4 border-t border-ink px-4 py-2 text-sm">
          <span>
            {worn.title}
            {worn.artist && ` by ${worn.artist.name}`}
          </span>
          {placed && (
            <span role={trouble ? 'alert' : undefined} className="tabular-nums">
              {trouble || `${cm(placed.width)} cm. Drag it.`}
            </span>
          )}
        </figcaption>
      </figure>
      <div className="grid max-w-xl gap-4 p-4 sm:p-6">
        <ul aria-label="Drawings to try" className="flex flex-wrap gap-2">
          {drawings.map((one) => (
            <li key={one.src}>
              <button
                type="button"
                onClick={() => {
                  setTrouble('');
                  setDrawing(one);
                }}
                aria-pressed={one.src === drawing.src}
                className="relative block size-16 border border-hair bg-plate outline-offset-[-3px] hover:border-violet aria-pressed:border-2 aria-pressed:border-violet sm:size-20"
              >
                <Image
                  src={one.src.replace(/\/full$/, '')}
                  alt={one.title}
                  fill
                  sizes="5rem"
                  unoptimized={one.src.startsWith('/art/')}
                  className="object-contain p-1.5 mix-blend-multiply"
                />
              </button>
            </li>
          ))}
        </ul>
        <Range
          label="Years later"
          says={years ? (years === 1 ? 'one year' : `${years} years`) : 'fresh'}
          value={years}
          min={0}
          max={20}
          onChange={setYears}
        />
        <div className="flex flex-wrap gap-2">
          <ButtonLink
            look="solid"
            href={drawing.slug ? `/try-on?design=${drawing.slug}` : '/try-on'}
          >
            Put it on a photo of you
          </ButtonLink>
          <ButtonLink href="/flash">See the whole wall</ButtonLink>
        </div>
      </div>
    </section>
  );
}
