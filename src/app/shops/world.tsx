import clsx from 'clsx';
import Link from 'next/link';
import { frame, named, onMap, type Pin } from '@/lib/map';

export type CityPin = Pin & { slug: string };

/**
 * The cities with a shop in them, pinned to a map. The list next to it says the same in words, so
 * this is left out for screen readers.
 */
export function World({ pins }: { pins: CityPin[] }) {
  return (
    <div className="bg-wall" aria-hidden="true">
      <Chart pins={pins} ratio={1.5} type={3.4} className="sm:hidden" />
      <Chart pins={pins} ratio={2.9} type={1.2} className="max-sm:hidden" />
    </div>
  );
}

/** Pins and names are sized in em; `type` is one em, in hundredths of the width of the map. */
function Chart({
  pins,
  ratio,
  type,
  className,
}: {
  pins: CityPin[];
  ratio: number;
  type: number;
  className: string;
}) {
  const { x, y, width, height } = frame(pins, ratio);
  const em = (width * type) / 100;
  const labels = named(pins, em, x + width);
  return (
    <svg
      viewBox={[x, y, width, height].map((n) => n.toFixed(2)).join(' ')}
      className={clsx('block w-full', className)}
      style={{ fontSize: `${em.toFixed(3)}px` }}
    >
      <use href="/coast.svg#land" className="fill-paper stroke-ink" strokeWidth={0.9} />
      {pins.map((pin) => {
        const at = onMap(pin);
        const side = labels.get(pin);
        return (
          <Link key={`${pin.slug} ${at.x}`} href={`/shops/in/${pin.slug}`} tabIndex={-1}>
            <g transform={`translate(${at.x} ${at.y})`} className="group cursor-pointer">
              <title>{`${pin.name}, ${pin.count === 1 ? 'one shop' : `${pin.count} shops`}`}</title>
              <circle r="1.1em" fill="transparent" />
              <circle r="0.38em" className="fill-red group-hover:fill-violet" />
              {side && (
                <text
                  x={side === 'left' ? '-0.65em' : '0.65em'}
                  dy="0.35em"
                  textAnchor={side === 'left' ? 'end' : 'start'}
                  className="fill-ink stroke-paper font-semibold [paint-order:stroke] group-hover:fill-violet"
                  strokeWidth="0.22em"
                >
                  {pin.name}
                  {pin.count > 1 && ` ${pin.count}`}
                </text>
              )}
            </g>
          </Link>
        );
      })}
    </svg>
  );
}
