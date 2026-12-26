'use client';

import { useState } from 'react';
import { inHours } from '@/lib/estimate';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';

const labels = {
  CONFIRMED: 'Say yes',
  DECLINED: 'Say no',
  CANCELLED: 'Cancel it',
  COMPLETED: 'It is done',
  NO_SHOW: 'They did not come',
};

export type Move = keyof typeof labels;

const LENGTHS = Array.from({ length: 24 }, (_, i) => (i + 1) * 30);

/** One question at a time: pick what to do, then fill in what goes with it. */
export function Moves({
  id,
  moves,
  name,
  minutes,
  price,
  currency,
  silent,
}: {
  id: string;
  moves: Move[];
  name: string;
  minutes: number;
  price: number | null;
  currency: string;
  /** they do not want to hear anything, only what happens to the booking */
  silent: boolean;
}) {
  const [first, second] = moves;
  const start = first === 'CONFIRMED' ? first : null;
  const [to, setTo] = useState<Move | null>(start);

  if (!to || !moves.includes(to))
    return (
      <div className="flex flex-wrap gap-2">
        {moves.map((move) => (
          <Button
            key={move}
            look={move === 'CANCELLED' ? 'red' : move === first && second ? 'solid' : 'line'}
            onClick={() => setTo(move)}
          >
            {labels[move]}
          </Button>
        ))}
      </div>
    );

  const no = to === 'CANCELLED' || to === 'DECLINED';
  return (
    <SendForm
      key={to}
      to={`/api/bookings/${id}`}
      method="PATCH"
      submit={labels[to]}
      look={no ? 'red' : 'solid'}
      done="noted"
      aside={
        <Button look="plain" onClick={() => setTo(to === 'CONFIRMED' ? 'DECLINED' : start)}>
          {to === 'CONFIRMED' ? 'Say no instead' : 'Never mind'}
        </Button>
      }
    >
      <input type="hidden" name="to" value={to} />
      {to === 'CONFIRMED' && (
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Price, ${currency}`} hint="Leave it empty to settle it later.">
            {(ids) => (
              <input
                {...ids}
                type="number"
                name="price"
                min={0}
                max={1_000_000}
                placeholder={price === null ? undefined : String(price)}
                className="field"
              />
            )}
          </Field>
          <Field label="Keep free for">
            {(ids) => (
              <select {...ids} name="minutes" defaultValue={minutes} className="field">
                {LENGTHS.map((length) => (
                  <option key={length} value={length}>
                    {inHours({ from: length / 60, to: length / 60 })}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      )}
      {(to === 'CONFIRMED' || no) && !silent && (
        <Field label={`A word to ${name}`}>
          {(ids) => <textarea {...ids} name="note" rows={3} maxLength={1000} className="field" />}
        </Field>
      )}
    </SendForm>
  );
}
