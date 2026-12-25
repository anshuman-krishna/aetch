import type { ReactNode } from 'react';
import { viewer } from '@/server/viewer';
import { NavLink } from '@/ui/nav-link';

/** Everything an artist or a shop runs their side of things with. */
export default async function Studio({ children }: { children: ReactNode }) {
  const me = await viewer();
  const rooms = [
    ...(me?.artist
      ? [
          ['/studio/bookings', 'Your book'],
          ['/studio/hours', 'Your hours'],
          ['/studio/flash', 'Your flash'],
          ['/studio/profile', 'Your page'],
        ]
      : []),
    ...(me?.shop
      ? [
          ['/studio/shop', 'Your shop'],
          ['/studio/shop-bookings', 'In the shop'],
        ]
      : []),
  ];
  return (
    <>
      {rooms.length > 1 && (
        <nav
          aria-label="Studio"
          className="mx-auto -mt-1 mb-3 flex w-full max-w-[86rem] gap-6 overflow-x-auto px-4 sm:-mt-3 sm:px-6 min-[90rem]:px-1"
        >
          {rooms.map(([href, label]) => (
            <NavLink key={href} href={href} className="caps py-2 whitespace-nowrap">
              {label}
            </NavLink>
          ))}
        </nav>
      )}
      {children}
    </>
  );
}
