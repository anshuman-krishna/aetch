'use client';

import { useId, type ReactNode } from 'react';

interface Props {
  label: string;
  /** the value in words, next to the label */
  says?: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export function Range({ label, says, value, min, max, step = 1, onChange }: Props) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="caps">
          {label}
        </label>
        <output htmlFor={id} className="text-sm tabular-nums">
          {says}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="h-8 w-full accent-violet"
        {...{ min, max, step, value }}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}
