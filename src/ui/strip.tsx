import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';

interface Small {
  id: string;
  title: string;
  slug: string;
  imageKey: string;
  width: number;
  height: number;
}

/** A few drawings in a row, cut off where the paper ends. */
export function Strip({ designs, className }: { designs: Small[]; className?: string }) {
  return (
    <ul className={clsx('flex h-36 overflow-hidden bg-plate', className)}>
      {designs.map(({ id, title, slug, imageKey, width, height }) => (
        <li key={id} className="h-full shrink-0 border-r border-hair">
          <Link
            href={`/flash/${slug}`}
            className="block h-full p-2.5 outline-offset-[-3px] hover:bg-white"
          >
            <span
              className="relative block h-full"
              style={{ aspectRatio: Math.min(2.4, Math.max(0.6, width / height)) }}
            >
              <Image
                src={`/files/${imageKey}`}
                alt={title}
                fill
                sizes="12rem"
                className="object-contain mix-blend-multiply"
              />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
