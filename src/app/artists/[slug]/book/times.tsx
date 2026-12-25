'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { addDays, type Day } from '@/lib/clock';
import { sayDay, sayTime } from '@/lib/dates';
import { Icon } from '@/ui/icons';
import { useZone } from '@/ui/when';

export interface OpenTimes {
  from: Day;
  first: Day;
  last: Day;
  days: { day: Day; starts: string[] }[];
}

const noon = (day: Day) => new Date(`${day}T12:00Z`);
const short = (day: Day, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(noon(day));

/** Two weeks as they stand in the artist's diary, and the free times of one day in them. */
export function Times({
  times,
  zone,
  place,
  start,
  busy,
  onStart,
  onTurn,
}: {
  times: OpenTimes;
  zone: string;
  place: string;
  start: string;
  busy: boolean;
  onStart: (start: string) => void;
  /** asks for the two weeks that begin on this day */
  onTurn: (from: Day) => void;
}) {
  const { days, from, first, last } = times;
  const here = useZone();
  const [picked, setPicked] = useState<Day>();
  const open =
    days.find(({ day, starts }) => day === picked && starts.length) ??
    days.find(({ starts }) => starts.length);
  const chosen = start ? new Date(start) : null;
  const elsewhere = chosen && here && sayTime(chosen, here) !== sayTime(chosen, zone);

  const turn = (by: number, label: string, off: boolean) => (
    <button
      type="button"
      disabled={off}
      onClick={() => onTurn(addDays(from, by))}
      aria-label={label}
      className="grid size-11 place-items-center border border-ink hover:border-violet hover:text-violet disabled:border-hair disabled:text-soft"
    >
      <Icon name="arrow" className={clsx('size-5', by < 0 && 'rotate-180')} />
    </button>
  );

  return (
    <div aria-busy={busy} className={clsx(busy && 'opacity-60')}>
      <div className="flex items-center justify-between gap-3">
        {turn(-14, 'Two weeks back', from <= first)}
        <p aria-live="polite" className="text-center font-semibold">
          {short(from, { day: 'numeric', month: 'short' })} to{' '}
          {short(addDays(from, 13), { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        {turn(14, 'Two weeks on', from >= last)}
      </div>
      <div
        role="group"
        aria-label="Day"
        className="mt-3 grid grid-cols-7 border-t border-l border-hair"
      >
        {days.map(({ day, starts }) => (
          <button
            key={day}
            type="button"
            disabled={!starts.length}
            aria-pressed={day === open?.day}
            onClick={() => {
              setPicked(day);
              onStart('');
            }}
            className="grid min-h-16 content-center justify-items-center gap-0.5 border-r border-b border-hair outline-offset-[-3px] not-disabled:hover:text-violet disabled:bg-wall disabled:text-soft aria-pressed:bg-ink aria-pressed:text-paper"
          >
            <span className="caps">{short(day, { weekday: 'short' })}</span>
            <span className={clsx('text-xl tabular-nums', starts.length && 'font-semibold')}>
              {Number(day.slice(8))}
            </span>
            <span className="sr-only">
              {short(day, { month: 'long' })}, {starts.length || 'no'} free times
            </span>
          </button>
        ))}
      </div>
      {open ? (
        <fieldset className="mt-4">
          <legend className="font-semibold">
            {sayDay(noon(open.day), 'UTC')}, {place} time
          </legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {open.starts.map((at) => (
              <label
                key={at}
                className="cursor-pointer border border-soft px-2.5 py-1.5 tabular-nums select-none hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-violet"
              >
                <input
                  type="radio"
                  name="startsAt"
                  value={at}
                  required
                  checked={at === start}
                  onChange={() => onStart(at)}
                  className="sr-only"
                />
                {sayTime(new Date(at), zone)}
              </label>
            ))}
          </div>
          {elsewhere && (
            <p role="status" className="mt-2 text-sm text-soft">
              {sayTime(chosen, zone)} in {place} is {sayTime(chosen, here)} on your clock.
            </p>
          )}
        </fieldset>
      ) : (
        <p role="status" className="mt-4">
          Nothing free in these two weeks for something this long.
        </p>
      )}
    </div>
  );
}
