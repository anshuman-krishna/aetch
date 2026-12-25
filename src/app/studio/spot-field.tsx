'use client';

import { useRef, useState } from 'react';
import { writeSpot } from '@/lib/map';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';

/** Where the pin goes on the map. We do not look addresses up, that would tell someone else. */
export function SpotField({ saved }: { saved?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState('');

  function here() {
    setSaid('Asking your device');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        input.current!.value = writeSpot(coords);
        setSaid(`Within ${Math.round(coords.accuracy)} metres of you`);
      },
      () => setSaid('Your device does not say where it is'),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  return (
    <Field
      label="Where on the map"
      hint={said || 'Paste a link from any map, or press the button when you are in the shop.'}
    >
      {(ids) => (
        <div className="flex gap-2">
          <input
            {...ids}
            ref={input}
            name="spot"
            defaultValue={saved}
            maxLength={500}
            placeholder="38.7139, -9.1334"
            className="field"
          />
          <Button onClick={here}>I am here</Button>
        </div>
      )}
    </Field>
  );
}
