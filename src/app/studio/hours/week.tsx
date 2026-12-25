'use client';

import { useState } from 'react';
import { clockTime } from '@/lib/clock';
import type { Hours } from '@/lib/slots';
import { SendForm, type Fields } from '@/ui/send-form';

// monday first, but counted from sunday like everywhere else
const days = [
  [1, 'Monday'],
  [2, 'Tuesday'],
  [3, 'Wednesday'],
  [4, 'Thursday'],
  [5, 'Friday'],
  [6, 'Saturday'],
  [0, 'Sunday'],
] as const;

const week = (fields: Fields) => ({
  week: days
    .filter(([day]) => fields[`open${day}`])
    .map(([weekday]) => ({
      weekday,
      opens: fields[`from${weekday}`],
      closes: fields[`to${weekday}`] === '00:00' ? '24:00' : fields[`to${weekday}`],
    })),
});

export function Week({ hours }: { hours: Hours[] }) {
  return (
    <SendForm to="/api/artist/hours" method="PUT" submit="Save the week" shape={week}>
      <div className="divide-y divide-hair border-y border-hair">
        {days.map(([weekday, name]) => (
          <Weekday
            key={weekday}
            weekday={weekday}
            name={name}
            now={hours.find((day) => day.weekday === weekday)}
          />
        ))}
      </div>
    </SendForm>
  );
}

function Weekday({ weekday, name, now }: { weekday: number; name: string; now?: Hours }) {
  const [open, setOpen] = useState(!!now);
  const time = (field: string, label: string, minutes: number) => (
    <input
      type="time"
      name={`${field}${weekday}`}
      aria-label={`${name}, ${label}`}
      defaultValue={clockTime(minutes % 1440)}
      step={1800}
      required
      className="field w-auto"
    />
  );
  return (
    <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 py-2">
      <label className="flex w-36 items-center gap-2">
        <input
          type="checkbox"
          name={`open${weekday}`}
          checked={open}
          onChange={({ target }) => setOpen(target.checked)}
          className="size-5 accent-violet"
        />
        {name}
      </label>
      {open ? (
        <span className="flex items-center gap-2">
          {time('from', 'from', now?.opens ?? 600)} to {time('to', 'until', now?.closes ?? 1080)}
        </span>
      ) : (
        <span className="text-soft">off</span>
      )}
    </div>
  );
}
