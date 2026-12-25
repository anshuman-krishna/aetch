'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { send } from '@/lib/api';
import { Button } from './button';
import { useSend } from './use-send';

type Value = string | number | boolean | null | string[];
export type Fields = Record<string, Value>;

/**
 * Reads a form the way our json endpoints want it: empty means null, numbers are numbers, a lone
 * checkbox is a boolean, and checkboxes marked `data-list` with a shared name are a list.
 */
function readFields(form: HTMLFormElement): Fields {
  const fields: Fields = {};
  for (const el of form.elements) {
    if (!('name' in el) || !el.name || el.matches(':disabled, [type=file]')) continue;
    const input = el as HTMLInputElement;
    if (input.type === 'checkbox' && input.dataset.list !== undefined) {
      const list = (fields[input.name] ??= []) as string[];
      if (input.checked) list.push(input.value);
    } else if (input.type === 'checkbox') fields[input.name] = input.checked;
    else if (input.type === 'radio') {
      if (input.checked) fields[input.name] = input.value || null;
    } else if (input.type === 'number')
      fields[input.name] = input.value ? input.valueAsNumber : null;
    else fields[input.name] = input.value.trim() || null;
  }
  return fields;
}

function withFile(form: HTMLFormElement): FormData {
  const data = new FormData();
  data.set('fields', JSON.stringify(readFields(form)));
  const picked = form.querySelector<HTMLInputElement>('input[type=file]')?.files?.[0];
  if (picked) data.set('file', picked);
  return data;
}

interface Props {
  to: string;
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  submit: string;
  look?: 'solid' | 'line' | 'red';
  /** shown after it worked, when the answer does not send people elsewhere */
  done?: string;
  /** the form has a file input: sends the picture next to the fields */
  files?: boolean;
  clear?: boolean;
  /** turns the fields into what the endpoint wants, when that is not a flat list */
  shape?: (fields: Fields) => unknown;
  aside?: ReactNode;
  className?: string;
  children?: ReactNode;
}

/** A form for our own api. An answer with a `next` path takes the person there. */
export function SendForm({
  to,
  method = 'POST',
  submit,
  look = 'solid',
  done = 'saved',
  files,
  clear,
  shape = (fields) => fields,
  aside,
  className = 'grid gap-5',
  children,
}: Props) {
  const router = useRouter();
  const { busy, error, run } = useSend();
  const [worked, setWorked] = useState(false);
  const ref = useRef<HTMLFormElement>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setWorked(false);
    const body = files ? withFile(form) : shape(readFields(form));
    const result = await run(() => send<{ next?: string } | undefined>(to, body, method));
    if (!result) return;
    if (result.answer?.next) router.push(result.answer.next);
    else setWorked(true);
    if (clear) ref.current?.reset();
    // the masthead outlives a page change, and may now have something else to say
    router.refresh();
  }

  return (
    <form ref={ref} onSubmit={onSubmit} aria-busy={busy} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" look={look} disabled={busy}>
          {busy ? 'one moment' : submit}
        </Button>
        {aside}
        <p role="status" className={clsx('empty:absolute', error ? 'text-red' : 'text-soft')}>
          {error || (worked && done)}
        </p>
      </div>
    </form>
  );
}
