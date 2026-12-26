'use client';

import clsx from 'clsx';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { send } from '@/lib/api';
import { Icon, type IconName } from './icons';

interface Props {
  /** takes a PUT to do it and a DELETE to take it back, and answers with the new count */
  to: string;
  icon: IconName;
  /** before and after */
  says: [string, string];
  /** what is being pinned, liked or followed, for those who cannot see what this sits on */
  what: string;
  count: number;
  on: boolean;
  signedIn: boolean;
  wide?: boolean;
}

export function Toggle({ to, icon, says, what, count, on, signedIn, wide }: Props) {
  const router = useRouter();
  const path = usePathname();
  const [now, setNow] = useState({ on, count });
  const [error, setError] = useState('');
  /** what the server said last, what was asked for since, and whether an answer is on its way */
  const known = useRef({ on, count });
  const wanted = useRef(on);
  const asking = useRef(false);

  async function press() {
    if (!signedIn) return router.push(`/sign-in?next=${encodeURIComponent(path)}`);
    wanted.current = !wanted.current;
    setError('');
    const { on: was, count: before } = known.current;
    setNow({ on: wanted.current, count: before + Number(wanted.current) - Number(was) });
    // two at once could arrive the wrong way round, so whoever presses again waits for the answer
    if (asking.current) return;
    asking.current = true;
    try {
      while (wanted.current !== known.current.on) {
        const next = wanted.current;
        const answer = await send<{ count: number }>(to, undefined, next ? 'PUT' : 'DELETE');
        known.current = { on: next, count: answer.count };
      }
    } catch (err) {
      wanted.current = known.current.on;
      setError((err as Error).message);
    }
    asking.current = false;
    setNow(known.current);
  }

  return (
    <span className="inline-grid shrink-0 justify-items-start gap-1">
      <button
        type="button"
        onClick={press}
        aria-pressed={now.on}
        className={clsx(
          'inline-flex items-center gap-1 tabular-nums hover:text-violet',
          wide
            ? 'min-h-11 border border-ink px-4 font-semibold hover:border-violet'
            : 'p-1 text-sm',
          now.on && 'text-violet',
        )}
      >
        <Icon name={icon} className={clsx('size-5', now.on && 'fill-current')} />
        {wide ? (
          <>
            {says[+now.on]}
            <span className="sr-only"> {what}</span>
          </>
        ) : (
          <span className="sr-only">
            {says[0]} {what},
          </span>
        )}
        <span className={clsx(wide && 'text-soft')}>{now.count}</span>
      </button>
      <span role="alert" className="max-w-48 text-sm leading-tight text-red empty:hidden">
        {error}
      </span>
    </span>
  );
}
