'use client';

import clsx from 'clsx';
import { useState, type KeyboardEvent } from 'react';

interface Props {
  title: string;
  /** what one of them is called when there are several: looks */
  what: string;
  days: { day: string; count: number }[];
  color: string;
}

/** A round number at or above the highest day, with a whole number halfway up. */
function top(highest: number) {
  for (let ten = 1; ; ten *= 10)
    for (const step of [4, 6, 10, 20]) if (step * ten >= highest) return step * ten;
}

/** One column a day. Pointing at one, or going along them with the arrow keys, says what it holds. */
export function DayChart({ title, what, days, color }: Props) {
  const [at, setAt] = useState<number>();
  const end = top(Math.max(...days.map(({ count }) => count)));
  const total = days.reduce((sum, { count }) => sum + count, 0);
  const said = at === undefined ? null : days[at];

  function onKeyDown(event: KeyboardEvent) {
    const last = days.length - 1;
    const now = at ?? last;
    const to = {
      ArrowLeft: now - 1,
      ArrowDown: now - 1,
      ArrowRight: now + 1,
      ArrowUp: now + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setAt(Math.min(last, Math.max(0, to)));
  }

  return (
    <figure className="min-w-0 p-4 sm:p-6">
      <figcaption className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-right">
          <strong className="text-xl font-semibold">{said ? said.count : total}</strong>{' '}
          <span className="text-soft">{said ? said.day : `${what} in ${days.length} days`}</span>
        </p>
      </figcaption>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div
          aria-hidden="true"
          className="flex h-40 flex-col justify-between text-right text-sm leading-none text-soft tabular-nums"
        >
          {[end, end / 2, 0].map((tick) => (
            <span key={tick} className="-my-1.5">
              {tick}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${title}, day by day`}
          aria-valuemin={0}
          aria-valuemax={days.length - 1}
          aria-valuenow={at ?? days.length - 1}
          aria-valuetext={said ? `${said.day}: ${said.count}` : `${total} in all`}
          onKeyDown={onKeyDown}
          onPointerLeave={() => setAt(undefined)}
          onBlur={() => setAt(undefined)}
          className="relative flex h-40 border-b border-soft"
        >
          <span className="absolute inset-x-0 top-0 border-t border-hair" />
          <span className="absolute inset-x-0 top-1/2 border-t border-hair" />
          {days.map(({ day, count }, i) => (
            <span
              key={day}
              onPointerEnter={() => setAt(i)}
              onPointerDown={() => setAt(i)}
              className="relative flex flex-1 items-end justify-center px-px"
            >
              <span
                className={clsx(
                  'block w-full max-w-6',
                  at !== undefined && at !== i && 'opacity-45',
                )}
                style={{ height: `${(count / end) * 100}%`, background: color }}
              />
            </span>
          ))}
        </div>
        <p aria-hidden="true" className="col-start-2 mt-1.5 flex justify-between text-sm text-soft">
          <span>{days[0].day}</span>
          <span>{days.at(-1)!.day}</span>
        </p>
      </div>
      <details className="mt-3">
        <summary className="text-sm text-soft hover:text-violet">
          As a table<span className="sr-only">: {title}</span>
        </summary>
        <table className="mt-2 w-full max-w-60 text-left text-sm">
          <thead>
            <tr className="border-b border-ink">
              <th className="py-1">Day</th>
              <th className="py-1 text-right">{what}</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ day, count }) => (
              <tr key={day} className="border-b border-hair">
                <td className="py-1">{day}</td>
                <td className="py-1 text-right tabular-nums">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
