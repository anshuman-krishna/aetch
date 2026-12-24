'use client';

import type { Placement } from '@prisma/client';
import { estimate, inHours } from '@/lib/estimate';
import { remarks } from '@/tryon/age';
import type { Skin } from '@/tryon/limb';
import { keepInReach, type Placed } from '@/tryon/placing';
import { tape } from '@/tryon/ruler';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Range } from './range';
import { cm, type Drawing } from './shared';

interface Props {
  skin: Skin;
  drawing: Drawing;
  ratio: number;
  placed: Placed;
  placement: Placement | null;
  years: number;
  onPlaced: (placed: Placed) => void;
  onYears: (years: number) => void;
}

export function FitPanel(props: Props) {
  const { skin, drawing, ratio, placed, placement, years, onPlaced, onYears } = props;
  const change = (part: Partial<Placed>) => onPlaced(keepInReach(skin, { ...placed, ...part }));
  const round = tape(skin.limb);
  const biggest = Math.max(80, Math.min(600, Math.max(round, skin.length * ratio)));
  const [widthCm, heightCm] = [placed.width / 10, placed.width / ratio / 10];
  const { palette, detail, styles, minWidthCm } = drawing;
  const tattoo = { placement, styles, palette };

  return (
    <section className="grid gap-4 border-b border-ink p-4 sm:px-6">
      <h2 className="text-xl font-semibold">Size</h2>
      <Range
        label="Width"
        says={`${cm(placed.width)} by ${cm(placed.width / ratio)} cm`}
        min={5}
        max={Math.round(biggest)}
        value={Math.round(placed.width)}
        onChange={(width) => change({ width })}
      />
      {minWidthCm != null && widthCm < minWidthCm - 0.05 && (
        <p className="text-sm text-red">
          {drawing.artist?.name ?? 'The artist'} does not tattoo this one under {minWidthCm} cm
          wide: it would blur.
        </p>
      )}
      <Range
        label="Turned"
        says={`${Math.round(placed.turn)}°`}
        min={-180}
        max={180}
        value={Math.round(placed.turn)}
        onChange={(turn) => change({ turn })}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          small
          aria-pressed={placed.mirrored}
          onClick={() => change({ mirrored: !placed.mirrored })}
          className="aria-pressed:border-violet aria-pressed:text-violet"
        >
          <Icon name="mirror" className="size-4" />
          Mirror
        </Button>
        {ratio > 1.6 && skin.limb.roundness > 0.35 && (
          <Button small onClick={() => change({ width: round, turn: 0, angle: 0 })}>
            All the way round
          </Button>
        )}
      </div>
      <Range
        label="Years from now"
        says={years === 0 ? 'fresh' : years === 1 ? 'after a year' : `after ${years} years`}
        min={0}
        max={20}
        value={years}
        onChange={onYears}
      />
      {years > 0 && (
        <p className="text-sm text-soft">
          How ink usually spreads and fades, not a promise. {remarks(tattoo).join(' ')}
        </p>
      )}
      <p>
        About{' '}
        <strong className="font-semibold">
          {inHours(estimate({ widthCm, heightCm, palette, detail, styles, placement }))}
        </strong>{' '}
        of work at this size.
      </p>
    </section>
  );
}
