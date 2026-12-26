import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { isTaken, type PlateDesign } from '@/server/flash';
import { Taken } from './taken';
import { Toggle } from './toggle';

interface Props {
  design: PlateDesign;
  pinned: boolean;
  signedIn: boolean;
  /** near the top of the page: do not wait until it scrolls into view */
  first?: boolean;
}

export const PinButton = ({
  design: { id, title, pinCount },
  ...rest
}: {
  design: Pick<PlateDesign, 'id' | 'title' | 'pinCount'>;
  on: boolean;
  signedIn: boolean;
  wide?: boolean;
}) => (
  <Toggle
    to={`/api/designs/${id}/pin`}
    icon="pin"
    says={['Pin', 'Pinned']}
    what={title}
    count={pinCount}
    {...rest}
  />
);

/** One drawing on the wall. Its width in the row follows from its own proportions. */
export function Plate({ design, pinned, signedIn, first }: Props) {
  const { slug, number, title, imageKey, width, height, kind, artist } = design;
  const ratio = Math.min(3.2, Math.max(0.62, width / height));
  const picture = `/files/${imageKey}`;
  return (
    <li
      className="group relative flex min-w-36 flex-col border-r border-b border-hair"
      style={{ flex: `${ratio} 1 calc(var(--row) * ${ratio.toFixed(3)})` }}
    >
      <Link
        href={`/flash/${slug}`}
        className="relative flex flex-1 items-center bg-plate p-4 outline-offset-[-3px]"
      >
        <span className="relative block w-full" style={{ aspectRatio: ratio }}>
          <Image
            src={picture}
            alt={title}
            fill
            priority={first}
            sizes={`${Math.round(ratio * 16)}rem`}
            className={clsx(
              'object-contain mix-blend-multiply',
              kind === 'FLASH' &&
                'transition-opacity duration-200 group-focus-within:opacity-0 group-hover:opacity-0 stencils:opacity-0',
            )}
          />
          {kind === 'FLASH' && (
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-contain bg-center bg-no-repeat opacity-0 transition-opacity duration-200 group-focus-within:bg-(image:--stencil) group-focus-within:opacity-100 group-hover:bg-(image:--stencil) group-hover:opacity-100 stencils:bg-(image:--stencil) stencils:opacity-100"
              style={{ '--stencil': `url(${picture}/stencil)` } as React.CSSProperties}
            />
          )}
        </span>
        {isTaken(design) && <Taken />}
      </Link>
      <div className="min-h-23 overflow-hidden border-t border-hair px-3 py-2 wrap-normal">
        <div className="float-right ml-2">
          <PinButton design={design} on={pinned} signedIn={signedIn} />
        </div>
        <p className="leading-tight">
          <span className="caps block text-soft">No. {number}</span>
          <span className="block font-semibold">{title}</span>
          <Link
            href={`/artists/${artist.slug}`}
            className="block truncate text-sm hover:text-violet"
          >
            {artist.name}
          </Link>
        </p>
      </div>
    </li>
  );
}

/** Rows that fill up the way flash is pinned to a wall: every drawing as wide as it is. */
export function PlateWall({
  designs,
  pins,
  signedIn,
  children,
}: {
  designs: PlateDesign[];
  pins: Set<string>;
  signedIn: boolean;
  children?: ReactNode;
}) {
  return (
    // the outer lines of the last column and row fall outside and are cut off
    <div className="overflow-hidden">
      <ul className="-mr-px -mb-px flex flex-wrap [--row:9.5rem] sm:[--row:15rem]">
        {designs.map((design, i) => (
          <Plate
            key={design.id}
            design={design}
            pinned={pins.has(design.id)}
            signedIn={signedIn}
            first={i < 6}
          />
        ))}
        {children}
        {/* takes up the slack, so a short last row is not blown up */}
        <li aria-hidden="true" className="h-0 grow-[40] basis-0" />
      </ul>
    </div>
  );
}
