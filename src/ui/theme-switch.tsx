'use client';

import { useState } from 'react';

const choices = { system: 'Like the device', light: 'Day', dark: 'Night' } as const;
export type Theme = keyof typeof choices;

/** Kept in a cookie, so the server already draws the right one and nothing flashes. */
function wear(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  const seconds = theme === 'system' ? 0 : 31_536_000;
  document.cookie = `theme=${theme}; path=/; max-age=${seconds}; samesite=lax`;
}

export function ThemeSwitch({ now }: { now: Theme }) {
  const [theme, setTheme] = useState(now);
  const choose = (next: Theme) => {
    setTheme(next);
    wear(next);
  };

  return (
    <fieldset className="grid grid-cols-3 border border-ink">
      <legend className="sr-only">Colours</legend>
      {Object.entries(choices).map(([value, label]) => (
        <label
          key={value}
          className="cursor-pointer border-ink px-1 py-1.5 text-center text-sm not-last:border-r has-checked:bg-ink has-checked:text-paper has-focus-visible:outline-2"
        >
          <input
            type="radio"
            name="theme"
            value={value}
            checked={theme === value}
            onChange={() => choose(value as Theme)}
            className="sr-only"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
