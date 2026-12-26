import { cookies } from 'next/headers';
import Link from 'next/link';
import { newsFor } from '@/server/live';
import { viewer } from '@/server/viewer';
import { Avatar } from './avatar';
import { ButtonLink } from './button';
import { more } from './footer';
import { Icon, type IconName } from './icons';
import { Live } from './live';
import { NavLink } from './nav-link';
import { Palette } from './palette';
import { Popover } from './popover';
import { ThemeSwitch, type Theme } from './theme-switch';

const places = {
  '/flash': 'Flash',
  '/try-on': 'Try on',
  '/artists': 'Artists',
  '/shops': 'Shops',
  '/wall': 'Wall',
};

/** One of the two things that may be waiting for somebody. */
function Waiting({
  href,
  icon,
  label,
  count,
}: {
  href: string;
  icon: IconName;
  label: string;
  count: number;
}) {
  return (
    <NavLink href={href} className="relative grid size-10 place-items-center">
      <Icon name={icon} className="size-6" />
      <span className="sr-only">
        {label}
        {count > 0 && `, ${count} new`}
      </span>
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 min-w-4.5 bg-red px-1 text-center text-xs/4.5 font-bold text-paper"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  );
}

export async function Masthead() {
  const me = await viewer();
  const news = me?.username ? await newsFor(me.id) : null;
  const own = {
    '/pinned': 'Pinned',
    '/try-on/kept': 'Tried on',
    '/draw': 'Your drawings',
    '/bookings': 'Your bookings',
    ...(me?.artist
      ? {
          '/studio': 'Your numbers',
          '/studio/bookings': 'Your book',
          '/studio/flash': 'Your flash',
        }
      : { '/welcome/artist': 'Open an artist page' }),
    ...(me?.shop && { '/studio/shop': 'Your shop' }),
    ...(me?.isAdmin && { '/admin': 'The desk' }),
    '/settings': 'Settings',
  };
  const theme = ((await cookies()).get('theme')?.value ?? 'system') as Theme;

  return (
    <header className="mx-auto mb-4 w-full max-w-[86rem] sm:mb-6">
      <a
        href="#main"
        className="caps sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-paper focus:p-3"
      >
        Skip to the page
      </a>
      <div className="flex items-center gap-6 px-4 py-3 sm:px-6 min-[90rem]:px-1">
        <Link href="/" className="gothic text-4xl hover:text-violet">
          Aetch
        </Link>
        {/* along the bottom on a phone, where the thumb is */}
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t border-ink bg-paper pb-[env(safe-area-inset-bottom)] md:static md:gap-6 md:border-0 md:bg-transparent md:p-0"
        >
          {Object.entries(places).map(([href, label]) => (
            <NavLink
              key={href}
              href={href}
              className="caps flex-1 py-4 text-center whitespace-nowrap md:py-2 md:text-[0.95rem]"
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <Palette
            pages={Object.entries({ ...places, ...more, ...(me && own) }).map(([href, label]) => ({
              href,
              label,
              what: 'Page',
            }))}
          />
          {news && (
            <>
              <Live mark={news.mark} />
              <Waiting href="/messages" icon="mail" label="Messages" count={news.messages} />
              <Waiting href="/notices" icon="bell" label="News" count={news.notices} />
            </>
          )}
          {me ? (
            <Popover
              button={
                <>
                  <span className="sr-only">Your account, {me.username}</span>
                  <Avatar name={me.name ?? me.username!} image={me.image} />
                </>
              }
            >
              <p className="border-b border-hair px-4 py-3">
                <span className="block font-semibold">{me.name}</span>
                <span className="text-sm text-soft">@{me.username}</span>
              </p>
              <nav aria-label="Account" className="grid border-b border-hair py-1">
                {Object.entries(own).map(([href, label]) => (
                  <NavLink key={href} href={href} className="px-4 py-2">
                    {label}
                  </NavLink>
                ))}
              </nav>
              <div className="border-b border-hair p-4">
                <ThemeSwitch now={theme} />
              </div>
              <form method="post" action="/api/sign-out">
                <button type="submit" className="w-full px-4 py-2.5 text-left hover:text-violet">
                  Sign out
                </button>
              </form>
            </Popover>
          ) : (
            <ButtonLink href="/sign-in" small>
              Sign in
            </ButtonLink>
          )}
        </div>
      </div>
      <div className="ruler" />
    </header>
  );
}
