'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { send } from '@/lib/api';
import type { Place } from '@/server/find';
import { Icon } from './icons';

const PAUSE = 150;

/** One box to get anywhere: the pages from the menu, and drawings, artists and shops by name. */
export function Palette({ pages }: { pages: Place[] }) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; places: Place[] }>({ q: '', places: [] });
  const [at, setAt] = useState(0);

  const words = q.trim().toLowerCase();
  const places = [
    ...pages.filter(({ label, what }) => `${label} ${what}`.toLowerCase().includes(words)),
    // what an earlier word found stays until the next answer is there, if it still fits
    ...(words.length > 1
      ? found.places.filter(
          ({ label, what }) =>
            found.q === words || `${label} ${what}`.toLowerCase().includes(words),
        )
      : []),
    ...(words
      ? [
          {
            href: `/flash?q=${encodeURIComponent(q.trim())}`,
            label: `Look for “${q.trim()}” in the flash`,
            what: 'titles, notes and artists',
          },
        ]
      : []),
  ];
  const chosen = Math.min(at, places.length - 1);

  useEffect(() => {
    const press = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else dialog.current?.showModal();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  useEffect(() => {
    if (words.length < 2) return;
    let late = false;
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ q: words });
        const answer = await send<{ found: Place[] }>(`/api/find?${query}`, undefined, 'GET');
        if (!late) setFound({ q: words, places: answer.found });
      } catch {
        // the pages and the plain search below them still work
      }
    }, PAUSE);
    return () => {
      late = true;
      clearTimeout(timer);
    };
  }, [words]);

  useEffect(() => {
    document.getElementById(`${id}-${chosen}`)?.scrollIntoView({ block: 'nearest' });
  }, [id, chosen]);

  function go(href: string) {
    dialog.current?.close();
    router.push(href);
  }

  function steer(event: KeyboardEvent) {
    // while a word is being put together, these keys belong to the keyboard
    if (event.nativeEvent.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) setAt((chosen + step + places.length) % places.length);
    else if (event.key === 'Enter' && places[chosen]) go(places[chosen].href);
    else return;
    event.preventDefault();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-keyshortcuts="Control+K Meta+K"
        className="grid size-10 place-items-center hover:text-violet"
      >
        <Icon name="search" className="size-6" />
        <span className="sr-only">Go to a page, a drawing or an artist</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Go to"
        onClose={() => {
          setQ('');
          setAt(0);
        }}
        onClick={(event) => event.target === dialog.current && dialog.current.close()}
        className="mx-auto mt-[10vh] w-[min(38rem,calc(100vw-2rem))] border border-ink bg-paper text-ink backdrop:bg-black/50"
      >
        <input
          autoFocus
          type="text"
          role="combobox"
          enterKeyHint="go"
          aria-label="A page, a drawing, an artist, a shop or a city"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={places.length ? `${id}-${chosen}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="A page, a drawing, an artist, a shop…"
          maxLength={80}
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            setAt(0);
          }}
          onKeyDown={steer}
          className="w-full border-b border-ink bg-paper px-4 py-3.5 text-lg outline-none placeholder:text-soft"
        />
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Where to"
          className="max-h-[60vh] overflow-y-auto"
        >
          {places.map(({ href, label, what, picture }, i) => (
            <li
              key={href}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === chosen}
              onClick={() => go(href)}
              onPointerMove={() => setAt(i)}
              className={clsx(
                'flex cursor-pointer items-center gap-3 border-b border-hair px-4 py-2 last:border-0',
                i === chosen && 'bg-wall',
              )}
            >
              {picture && (
                // eslint-disable-next-line @next/next/no-img-element -- one small size, already made on upload
                <img
                  src={`/files/${picture}/thumb`}
                  alt=""
                  className="size-10 border border-hair bg-plate object-contain"
                />
              )}
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <span className="shrink-0 text-sm text-soft">{what}</span>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
