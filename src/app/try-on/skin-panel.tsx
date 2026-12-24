'use client';

import type { Placement } from '@prisma/client';
import clsx from 'clsx';
import { useId, useState } from 'react';
import { placements } from '@/lib/labels';
import type { Limb } from '@/tryon/limb';
import { shapes, tones, type Shape } from '@/tryon/practice';
import { known, tape, type Known } from '@/tryon/ruler';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Select } from '@/ui/select';
import { Range } from './range';
import { cm } from './shared';

export type Mode = 'place' | 'outline' | 'measure';

interface Props {
  shape: Shape | null;
  tone: number;
  limb: Limb;
  mode: Mode;
  placement: Placement | null;
  /** what the size on the photo rests on, for somebody's own photo */
  measured: 'guess' | 'line' | 'tape';
  onShape: (shape: Shape) => void;
  onTone: (tone: number) => void;
  onPhoto: (file: File) => void;
  onMode: (mode: Mode) => void;
  onLimb: (limb: Limb) => void;
  onLength: (mm: number) => void;
  onTape: (mm: number) => void;
  onPlacement: (placement: Placement | null) => void;
}

const names = ['lightest', 'light', 'medium', 'tan', 'dark', 'darkest'];

export function SkinPanel(props: Props) {
  const { shape, tone, placement, onShape, onTone, onPhoto, onPlacement } = props;
  const id = useId();
  return (
    <section className="grid gap-4 border-b border-ink p-4 sm:px-6">
      <h2 className="text-xl font-semibold">Skin</h2>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(shapes) as Shape[]).map((key) => (
          <Button
            key={key}
            small
            aria-pressed={shape === key}
            onClick={() => onShape(key)}
            className="aria-pressed:border-violet aria-pressed:text-violet"
          >
            {shapes[key].label}
          </Button>
        ))}
        <label
          className={clsx(
            'inline-flex min-h-8 cursor-pointer items-center gap-2 border px-2.5 text-sm font-semibold hover:border-violet hover:text-violet has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet',
            shape ? 'border-ink' : 'border-violet text-violet',
          )}
        >
          <Icon name="camera" className="size-4" />
          {shape ? 'My own photo' : 'Another photo'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={({ target }) => {
              if (target.files?.[0]) onPhoto(target.files[0]);
              target.value = '';
            }}
          />
        </label>
      </div>

      {shape ? (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Skin tone</legend>
          {tones.map((colour, i) => (
            <label
              key={colour}
              className="relative size-8 cursor-pointer border border-soft has-checked:outline-2 has-checked:outline-offset-2 has-checked:outline-violet has-focus-visible:outline-4"
              style={{ background: colour }}
            >
              <span className="sr-only">{names[i]}</span>
              <input
                type="radio"
                name={`${id}-tone`}
                checked={tone === i}
                onChange={() => onTone(i)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          ))}
        </fieldset>
      ) : (
        <OwnPhoto {...props} />
      )}

      <label className="grid gap-1.5">
        <span className="caps">Where is this?</span>
        <Select
          options={placements}
          none="Not saying"
          value={placement ?? ''}
          onChange={({ target }) => onPlacement((target.value || null) as Placement | null)}
        />
      </label>
    </section>
  );
}

function OwnPhoto({ limb, mode, measured, onMode, onLimb, onLength, onTape }: Props) {
  const [thing, setThing] = useState<Known>('card');
  const tab = (value: Mode, label: string) => (
    <Button
      small
      aria-pressed={mode === value}
      onClick={() => onMode(value)}
      className="aria-pressed:border-violet aria-pressed:bg-violet aria-pressed:text-paper"
    >
      {label}
    </Button>
  );
  return (
    <>
      <p className="border-l-2 border-violet pl-3 text-sm">
        Your photo is on this device only. Nobody gets it, us included, unless you press Keep it.
      </p>
      <div className="flex flex-wrap gap-2">
        {tab('outline', '1. Outline')}
        {tab('measure', '2. Real size')}
        {tab('place', '3. Place it')}
      </div>
      {mode === 'outline' && (
        <>
          <p>Drag the dots until the outline sits on your arm, leg or whatever it is.</p>
          <Range
            label="Surface"
            says={
              limb.roundness < 0.35
                ? 'flat, like a back'
                : limb.roundness > 0.75
                  ? 'round, like an arm'
                  : 'in between'
            }
            min={0}
            max={1}
            step={0.05}
            value={limb.roundness}
            onChange={(roundness) => onLimb({ ...limb, roundness })}
          />
          <Range
            label="Pointing"
            says={
              Math.abs(limb.tilt) < 4
                ? 'straight across the picture'
                : `${Math.abs(limb.tilt)}° ${limb.tilt > 0 ? 'towards you' : 'away from you'}`
            }
            min={-60}
            max={60}
            value={limb.tilt}
            onChange={(tilt) => onLimb({ ...limb, tilt })}
          />
        </>
      )}
      {mode === 'measure' && (
        <>
          <p>
            {measured === 'guess'
              ? 'For now the size is a guess. Two ways to make it real:'
              : `Measured. It is ${cm(tape(limb))} cm round the middle.`}
          </p>
          <label className="grid gap-1.5">
            <span className="caps">Drag the red line over something in the photo</span>
            <span className="flex gap-2">
              <Select
                options={Object.fromEntries(
                  Object.entries(known).map(([key, { label }]) => [key, label]),
                )}
                value={thing}
                onChange={({ target }) => setThing(target.value as Known)}
              />
              <Button onClick={() => onLength(known[thing].mm)}>Use it</Button>
            </span>
          </label>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const field = event.currentTarget.elements.namedItem('round') as HTMLInputElement;
              onTape(field.valueAsNumber * 10);
            }}
            className="grid gap-1.5"
          >
            <label htmlFor="round" className="caps">
              Or put a tape measure round the middle, in cm
            </label>
            <span className="flex gap-2">
              <input
                id="round"
                name="round"
                type="number"
                min="4"
                max="150"
                step="0.1"
                required
                className="field"
              />
              <Button type="submit">Use it</Button>
            </span>
          </form>
        </>
      )}
    </>
  );
}
