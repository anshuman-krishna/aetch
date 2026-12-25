'use client';

import { useSyncExternalStore } from 'react';
import { placeOf, sayDay, sayTime } from '@/lib/dates';

const never = () => () => {};

/** The time zone this browser is in. Null on the server, which cannot know. */
export const useZone = () =>
  useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );

/** A time on the clock where it happens, and on the reader's own when that says something else. */
export function When({
  from,
  to,
  zone,
  place = placeOf(zone),
}: {
  from: Date;
  to: Date;
  zone: string;
  place?: string;
}) {
  const here = useZone();
  const day = here && sayDay(from, here);
  return (
    <>
      <time dateTime={from.toISOString()}>
        {sayDay(from, zone)},{' '}
        <span className="whitespace-nowrap">
          {sayTime(from, zone)} to {sayTime(to, zone)}
        </span>
      </time>
      {here && sayTime(from, here) !== sayTime(from, zone) && (
        <span className="block text-sm text-soft">
          {place} time. That is {day !== sayDay(from, zone) && `${day}, `}
          <span className="whitespace-nowrap">
            {sayTime(from, here)} to {sayTime(to, here)}
          </span>{' '}
          on your clock.
        </span>
      )}
    </>
  );
}
