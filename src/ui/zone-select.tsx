'use client';

import { useSyncExternalStore, type ComponentProps } from 'react';

const never = () => () => {};

/** Starts on the zone this device is in, unless there is a saved one. */
export function ZoneSelect({
  zones,
  saved,
  ...rest
}: ComponentProps<'select'> & { zones: string[]; saved?: string }) {
  const here = useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => 'UTC',
  );
  const start = saved ?? (zones.includes(here) ? here : 'UTC');
  return (
    <select key={start} name="timeZone" defaultValue={start} className="field" {...rest}>
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {zone.replaceAll('_', ' ')}
        </option>
      ))}
    </select>
  );
}
