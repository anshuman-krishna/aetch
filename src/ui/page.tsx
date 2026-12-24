import clsx from 'clsx';
import type { ReactNode } from 'react';

interface Props {
  title: ReactNode;
  /** the line next to the title */
  note?: ReactNode;
  actions?: ReactNode;
  narrow?: boolean;
  children: ReactNode;
}

/** One sheet of paper on the wall. */
export function Page({ title, note, actions, narrow, children }: Props) {
  return (
    <main
      id="main"
      className={clsx(
        'mx-auto w-full border-ink bg-paper max-sm:border-y sm:mb-10 sm:border',
        narrow ? 'max-w-3xl' : 'max-w-[86rem]',
      )}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-ink px-4 pt-5 pb-4 sm:px-6">
        <h1 className="gothic text-5xl sm:text-6xl">{title}</h1>
        {note && <p className="max-w-prose flex-1 basis-60 text-soft">{note}</p>}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </main>
  );
}
