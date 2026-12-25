'use client';

import { useRouter } from 'next/navigation';
import { useRef, useTransition, type ReactNode } from 'react';
import { Button } from './button';

type Now = Record<string, string | undefined>;

interface Props {
  to: string;
  /** what the address asks for right now */
  now: Now;
  /** values that go without saying, and so stay out of the address */
  usual?: Now;
  find: { label: string; example: string };
  children: ReactNode;
}

/** Filters as a sentence made of `Pick`s. Without scripts it is a plain form with a button. */
export function FilterForm({ to, now, usual = {}, find, children }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [busy, start] = useTransition();

  function show() {
    const query = new URLSearchParams();
    for (const [name, value] of new FormData(form.current!))
      if (value && value !== usual[name]) query.set(name, String(value));
    start(() => router.push(query.size ? `${to}?${query}` : to, { scroll: false }));
  }

  return (
    <form
      ref={form}
      // new answers from the address (back button, a link) start the fields over
      key={JSON.stringify(now)}
      action={to}
      role="search"
      aria-busy={busy}
      onChange={({ target }) => {
        if ((target as Element).matches('select')) show();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        show();
      }}
      className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-ink px-4 py-3 sm:px-6"
    >
      <p className="flex flex-1 basis-80 flex-wrap items-baseline gap-x-2 gap-y-1 text-lg">
        {children}
      </p>
      <div className="flex w-full gap-2 sm:w-72">
        <input
          type="search"
          name="q"
          defaultValue={now.q}
          maxLength={80}
          aria-label={find.label}
          placeholder={find.example}
          className="field"
        />
        <Button type="submit">Find</Button>
      </div>
    </form>
  );
}

/** One word of the sentence that can be changed. */
export function Pick({
  name,
  label,
  value,
  options,
  any,
}: {
  name: string;
  label: string;
  value?: string;
  options: Record<string, string>;
  /** what it says when nothing is picked */
  any?: string;
}) {
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={value ?? ''}
      className="max-w-full [field-sizing:content] border-b-2 border-ink bg-paper font-semibold hover:border-violet hover:text-violet"
    >
      {any && <option value="">{any}</option>}
      {Object.entries(options).map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  );
}
