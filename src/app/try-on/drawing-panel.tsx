'use client';

import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/ui/icons';
import type { Drawing, Thumb } from './shared';

interface Props {
  drawing: Drawing;
  thumbs: Thumb[];
  onOwn: (file: File) => void;
}

export function DrawingPanel({ drawing, thumbs, onOwn }: Props) {
  return (
    <section className="grid gap-3 border-b border-ink p-4 sm:px-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">Drawing</h2>
        <Link href="/flash" className="link text-sm">
          The whole wall
        </Link>
      </div>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        <li>
          <label
            className={clsx(
              'grid size-20 cursor-pointer place-items-center content-center gap-1 border border-dashed p-1 text-center text-xs leading-tight hover:border-violet hover:text-violet has-focus-visible:outline-2 has-focus-visible:outline-violet',
              drawing.slug ? 'border-soft' : 'border-violet text-violet',
            )}
          >
            <Icon name="upload" />
            Your own
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={({ target }) => {
                if (target.files?.[0]) onOwn(target.files[0]);
                target.value = '';
              }}
            />
          </label>
        </li>
        {thumbs.map(({ slug, title, src }) => (
          <li key={slug}>
            <Link
              href={`/try-on?design=${slug}`}
              replace
              scroll={false}
              prefetch={false}
              aria-current={slug === drawing.slug || undefined}
              className="relative block size-20 border border-hair bg-plate outline-offset-[-3px] hover:border-violet aria-[current]:border-2 aria-[current]:border-violet"
            >
              <Image
                src={src}
                alt={title}
                fill
                sizes="5rem"
                className="object-contain p-1.5 mix-blend-multiply"
              />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-soft">
        Only an idea so far?{' '}
        <Link href="/draw" className="link">
          Describe it
        </Link>{' '}
        and get a drawing to try on.
      </p>
    </section>
  );
}
