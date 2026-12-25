import clsx from 'clsx';
import { splitLinks } from '@/lib/links';

/** What somebody typed: their line breaks stay, and web addresses can be followed. */
export function Words({ children, className }: { children: string; className?: string }) {
  return (
    <p className={clsx('break-words whitespace-pre-line', className)}>
      {splitLinks(children).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} rel="nofollow noopener ugc" className="link">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}
