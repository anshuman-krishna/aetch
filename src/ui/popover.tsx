'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  /** what the button shows; it also has to say what the button is */
  button: ReactNode;
  buttonClass?: string;
  panelClass?: string;
  children: ReactNode;
}

/** A disclosure that closes on escape, on a click elsewhere, and when the page changes. */
export function Popover({ button, buttonClass, panelClass, children }: Props) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();

  useEffect(() => {
    ref.current?.removeAttribute('open');
  }, [path]);

  useEffect(() => {
    const close = (event: Event) => {
      const box = ref.current;
      if (!box?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        box.querySelector('summary')?.focus();
      } else if (box.contains(event.target as Node)) return;
      box.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary className={`list-none [&::-webkit-details-marker]:hidden ${buttonClass ?? ''}`}>
        {button}
      </summary>
      <div
        className={`absolute z-20 border border-ink bg-paper ${panelClass ?? 'top-full right-0 mt-2 w-64'}`}
      >
        {children}
      </div>
    </details>
  );
}
