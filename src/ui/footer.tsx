import Link from 'next/link';

/** The pages that are not in the masthead. */
export const more = {
  '/notes': 'Before and after',
  '/events': 'Conventions',
  '/draw': 'Describe a tattoo',
  '/welcome/artist': 'For artists',
  '/welcome/shop': 'For shops',
  '/notes/what-we-keep': 'What we keep',
};

export const Footer = () => (
  <footer className="mx-auto w-full max-w-[86rem] px-4 pb-10 sm:px-6 min-[90rem]:px-1">
    <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-1">
      {Object.entries(more).map(([href, label]) => (
        <Link key={href} href={href} className="caps py-2 text-soft hover:text-violet">
          {label}
        </Link>
      ))}
    </nav>
  </footer>
);
