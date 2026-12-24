'use client';

import clsx from 'clsx';
import Image from 'next/image';
import { useState } from 'react';
import type { PlateDesign } from '@/server/flash';
import { Taken } from '@/ui/taken';

const views = { drawing: 'Drawing', stencil: 'Stencil' } as const;

export function PlateView({ design, taken }: { design: PlateDesign; taken: boolean }) {
  const [view, setView] = useState<keyof typeof views>('drawing');
  const { title, imageKey, width, height, kind } = design;
  return (
    <div className="relative grid min-h-72 place-items-center bg-plate p-6 sm:p-10">
      <Image
        src={`/files/${imageKey}${view === 'stencil' ? '/stencil' : ''}`}
        unoptimized={view === 'stencil'}
        alt={view === 'stencil' ? `${title}, line work only` : title}
        width={width}
        height={height}
        priority
        sizes="(min-width: 64rem) 60rem, 100vw"
        className="max-h-[72vh] w-auto max-w-full object-contain mix-blend-multiply"
      />
      {taken && <Taken />}
      {kind === 'FLASH' && (
        <fieldset className="absolute right-3 bottom-3 flex border border-black bg-plate text-black">
          <legend className="sr-only">Show it as</legend>
          {Object.entries(views).map(([value, label]) => (
            <label
              key={value}
              className={clsx(
                'caps cursor-pointer px-3 py-2 has-focus-visible:outline-2',
                view === value && 'bg-black text-white',
              )}
            >
              <input
                type="radio"
                name="view"
                checked={view === value}
                onChange={() => setView(value as keyof typeof views)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
