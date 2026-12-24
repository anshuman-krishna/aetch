'use client';

import clsx from 'clsx';
import { useEffect, useId, useState } from 'react';
import { Icon } from './icons';

/** A file input that takes drops and shows what was picked. */
export function PictureInput({
  label,
  hint,
  required,
  square,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  square?: boolean;
}) {
  const id = useId();
  const [preview, setPreview] = useState<string>();
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="caps">
        {label}
      </label>
      <div
        className={clsx(
          'relative grid place-items-center border border-dashed border-soft bg-plate text-black hover:border-violet has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet',
          square ? 'size-32' : 'min-h-64',
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local file, nothing to optimise
          <img
            src={preview}
            alt="What you picked"
            className={square ? 'size-full object-cover' : 'max-h-96 max-w-full object-contain p-4'}
          />
        ) : (
          <span className="grid justify-items-center gap-2 p-4 text-center text-sm">
            <Icon name="upload" className="size-7" />
            {square ? 'Pick one' : 'Drop it here, or click to pick'}
          </span>
        )}
        <input
          id={id}
          type="file"
          name="file"
          required={required}
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={({ target }) =>
            setPreview(target.files?.[0] && URL.createObjectURL(target.files[0]))
          }
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </div>
      {hint && <p className="text-sm text-soft">{hint}</p>}
    </div>
  );
}
