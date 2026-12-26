import type { Style } from '@prisma/client';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { after } from '@/tryon/age';
import type { Note } from './notes';

const YEARS = 20;
const TIMES = 4;

const lines: { name: string; mm: number; styles: Style[] }[] = [
  { name: 'A bold line', mm: 0.9, styles: ['TRADITIONAL'] },
  { name: 'An ordinary one', mm: 0.5, styles: [] },
  { name: 'A fine one', mm: 0.25, styles: ['FINE_LINE'] },
];

const kinds: { styles: Style[]; name: string; says: string }[] = [
  {
    name: 'Traditional',
    styles: ['TRADITIONAL'],
    says: 'A thick outline, few colours, and the old pictures: roses, swallows, daggers. The outline holds it together long after the colour has gone soft.',
  },
  {
    name: 'Neo-traditional',
    styles: ['NEO_TRADITIONAL'],
    says: 'The same idea with thinner lines, more colours and more shading. It wants a touch-up sooner.',
  },
  {
    name: 'Japanese',
    styles: ['JAPANESE'],
    says: 'Big pictures for a whole arm or back, with wind and waves behind them. Strong contrast, so they age well. They take many sittings, so pick somebody you like talking to.',
  },
  {
    name: 'Realism',
    styles: ['REALISM'],
    says: 'Soft shading and hardly any outline. It needs room: the smaller it is, the sooner the detail runs together.',
  },
  {
    name: 'Fine line and minimalist',
    styles: ['FINE_LINE', 'MINIMALIST'],
    says: 'Thin needles and little ink. Few things look better on the first day, and few change more afterwards. Leave air between the lines and plan for a touch-up.',
  },
  {
    name: 'Blackwork and tribal',
    styles: ['BLACKWORK', 'TRIBAL'],
    says: 'A lot of solid black. It outlasts nearly everything, and it is the hardest to change or cover once you have it.',
  },
  {
    name: 'Dotwork and geometric',
    styles: ['DOTWORK', 'GEOMETRIC'],
    says: 'Shading made of dots, or patterns that have to be exact. Arms turn and ribs bend, so straight lines want a flat piece of you.',
  },
  {
    name: 'Watercolour',
    styles: ['WATERCOLOR'],
    says: 'Colour without an outline. When the colour pales there is nothing left to hold the shape, which is why some artists hide a few black lines in it.',
  },
];

const ink = ([r, g, b]: number[]) => `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(' ')})`;

/** The same line year after year, drawn with the numbers the try-on uses. */
function Ageing() {
  const width = (mm: number, styles: Style[], years: number) =>
    mm + 2 * after(years, { styles }).spread;
  return (
    <figure>
      <div className="border border-hair bg-plate p-4 text-black">
        {lines.map(({ name, mm, styles }) => (
          <div key={name} className="mb-3">
            <p className="text-sm">
              {name}, {mm} mm
            </p>
            <svg
              viewBox={`0 0 ${YEARS} 1.6`}
              preserveAspectRatio="none"
              aria-hidden="true"
              className="block w-full"
              style={{ height: `${1.6 * TIMES}mm` }}
            >
              {Array.from({ length: YEARS * 2 }, (_, i) => {
                const wide = width(mm, styles, i / 2);
                return (
                  <rect
                    key={i}
                    x={i / 2}
                    y={(1.6 - wide) / 2}
                    width="0.52"
                    height={wide}
                    fill={ink(after(i / 2, { styles }).black)}
                  />
                );
              })}
            </svg>
          </div>
        ))}
        <p className="caps flex justify-between border-t border-black pt-1">
          <span>Fresh</span>
          <span>5 years</span>
          <span>10</span>
          <span>15</span>
          <span>20</span>
        </p>
      </div>
      <figcaption>
        Drawn {TIMES} times as big.{' '}
        {lines
          .map(
            ({ name, mm, styles }) =>
              `${name} of ${mm} mm is about ${width(mm, styles, YEARS).toFixed(1)} mm wide after ${YEARS} years.`,
          )
          .join(' ')}{' '}
        These are rules of thumb from the trade, the same ones the years in the{' '}
        <Link href="/try-on">try-on</Link> go by. Your skin may do better or worse.
      </figcaption>
    </figure>
  );
}

const example = (styles: Style[]) =>
  db.design.findFirst({
    where: { ...onTheWall, kind: 'FLASH', styles: { hasSome: styles } },
    orderBy: [{ pinCount: 'desc' }, { number: 'asc' }],
    select: { slug: true, title: true, imageKey: true, artist: { select: { name: true } } },
  });

async function Lasting() {
  const examples = await Promise.all(kinds.map(({ styles }) => example(styles)));
  return (
    <>
      <p>
        Ink moves. A line gets a little wider and a little greyer, most of it in the first years.
        How much depends on the line, on where it sits and on how much sun it sees.
      </p>
      <Ageing />
      <p>
        So the gap between two lines matters as much as the lines. Turn the years up in the try-on
        before you make a drawing smaller.
      </p>

      <h2>Style by style</h2>
      <ul className="!max-w-none">
        {kinds.map(({ name, styles, says }, i) => {
          const one = examples[i];
          return (
            <li key={name} className="flex gap-4 border-t border-hair py-4 sm:gap-6">
              {one ? (
                <Link
                  href={`/flash/${one.slug}`}
                  className="relative block size-28 shrink-0 border border-hair bg-plate sm:size-36"
                >
                  <Image
                    src={`/files/${one.imageKey}`}
                    alt={`${one.title} by ${one.artist.name}`}
                    fill
                    sizes="9rem"
                    className="object-contain p-2 mix-blend-multiply"
                  />
                </Link>
              ) : (
                <span className="size-28 shrink-0 border border-dashed border-hair sm:size-36" />
              )}
              <div>
                <h3>{name}</h3>
                <p>{says}</p>
                {one && (
                  <p>
                    <Link href={`/flash?style=${styles[0]}`}>On the wall now</Link>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <h2>Then pick a person</h2>
      <p>
        Most people do two or three styles really well. An{' '}
        <Link href="/artists">artist’s page</Link> counts what they have hung, so you can see which.
      </p>
    </>
  );
}

export const lasting: Note = {
  slug: 'choosing-a-style',
  title: 'What lasts',
  about: 'How the styles age, and what that means for size and place.',
  body: Lasting,
};
