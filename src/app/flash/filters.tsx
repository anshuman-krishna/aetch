'use client';

import { useRouter } from 'next/navigation';
import { useRef, useTransition, type ReactNode } from 'react';
import { palettes, placements, styles } from '@/lib/labels';
import { Button } from '@/ui/button';

type Now = Record<'kind' | 'style' | 'placement' | 'palette' | 'sort' | 'q', string | undefined>;

const lower = (list: Record<string, string>) =>
  Object.entries(list).map(([value, label]) => [value, label.toLowerCase()]);

/** The filters as a sentence. Without scripts it is a plain form with a button. */
export function Filters({ now, sorts }: { now: Now; sorts: Record<string, string> }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [busy, start] = useTransition();

  function show() {
    const query = new URLSearchParams();
    for (const [name, value] of new FormData(form.current!))
      if (value) query.set(name, String(value));
    for (const [name, usual] of [
      ['kind', 'flash'],
      ['sort', 'latest'],
    ])
      if (query.get(name) === usual) query.delete(name);
    start(() => router.push(query.size ? `/flash?${query}` : '/flash', { scroll: false }));
  }

  const pick = (name: keyof Now, label: string, options: string[][], any?: string): ReactNode => (
    <select
      name={name}
      aria-label={label}
      defaultValue={now[name] ?? ''}
      onChange={show}
      className="max-w-full [field-sizing:content] border-b-2 border-ink bg-paper font-semibold hover:border-violet hover:text-violet"
    >
      {any && <option value="">{any}</option>}
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <form
      ref={form}
      // new answers from the address (back button, a link) start the fields over
      key={JSON.stringify(now)}
      action="/flash"
      role="search"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        show();
      }}
      className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-ink px-4 py-3 sm:px-6"
    >
      <p className="flex flex-1 basis-80 flex-wrap items-baseline gap-x-2 gap-y-1 text-lg">
        Show me
        {pick('kind', 'Drawings or finished work', [
          ['flash', 'drawings'],
          ['work', 'finished tattoos'],
        ])}
        in
        {pick('style', 'Style', lower(styles), 'any style')}
        for
        {pick('placement', 'Where on the body', lower(placements), 'any place')}
        in
        <span className="whitespace-nowrap">
          {pick('palette', 'Ink', lower(palettes), 'any ink')},
        </span>
        {pick('sort', 'Order', Object.entries(sorts))}
      </p>
      <div className="flex w-full gap-2 sm:w-72">
        <input
          type="search"
          name="q"
          defaultValue={now.q}
          maxLength={80}
          aria-label="Search titles, notes and artists"
          placeholder="A rose, a name…"
          className="field"
        />
        <Button type="submit">Find</Button>
      </div>
    </form>
  );
}
