import Link from 'next/link';
import { ThemeSwitch, type Theme } from './theme-switch';

/** The pages that are not in the masthead. */
export const more = {
  '/notes': 'Before and after',
  '/events': 'Conventions',
  '/draw': 'Describe a tattoo',
  '/welcome/artist': 'For artists',
  '/welcome/shop': 'For shops',
  '/notes/what-we-keep': 'What we keep',
};

export const Footer = ({ theme }: { theme: Theme }) => (
  <footer className="mx-auto flex w-full max-w-[86rem] flex-wrap items-center justify-between gap-x-6 gap-y-4 px-4 pb-10 max-sm:pt-4 sm:px-6 min-[90rem]:px-1">
    <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-1">
      {Object.entries(more).map(([href, label]) => (
        <Link key={href} href={href} className="caps py-2 text-soft hover:text-violet">
          {label}
        </Link>
      ))}
    </nav>
    <ThemeSwitch now={theme} />
  </footer>
);
