import Link from 'next/link';
import { styles } from '@/lib/labels';
import { money } from '@/lib/places';
import type { ArtistLine } from '@/server/artists';
import { Avatar } from './avatar';
import { Strip } from './strip';
import { Verified } from './verified';

/** Artists one below the other, each with the newest things from their wall. */
export function ArtistList({
  artists,
  asides,
  shop,
}: {
  artists: ArtistLine[];
  /** something extra to say about one of them, by artist id */
  asides?: Record<string, string>;
  /** the shop whose page this is, so that a booking is for there */
  shop?: string;
}) {
  return (
    <ul className="divide-y divide-hair">
      {artists.map((artist) => (
        <li key={artist.id} className="grid md:grid-cols-[21rem_minmax(0,1fr)]">
          <div className="flex gap-3 px-4 py-3 sm:pl-6">
            <Avatar name={artist.name} image={artist.user.image} />
            <div className="min-w-0 leading-snug">
              <h2 className="text-xl font-semibold">
                <Link href={`/artists/${artist.slug}`} className="hover:text-violet">
                  {artist.name}
                </Link>
                {artist.verified && <Verified />}
              </h2>
              <p className="text-soft">
                {[artist.city, asides?.[artist.id]].filter(Boolean).join(', ')}
              </p>
              <p className="mt-1 text-sm">
                {artist.styles.map((style) => styles[style]).join(', ')}
              </p>
              <p className="text-sm">
                {artist.hourlyRate && `${money(artist.hourlyRate, artist.currency)} an hour`}
                {!artist.takingBookings && (
                  <span className="text-red">
                    {artist.hourlyRate ? ', ' : ''}books closed for now
                  </span>
                )}
              </p>
              {shop && artist.takingBookings && (
                <Link
                  href={`/artists/${artist.slug}/book?shop=${shop}`}
                  className="link mt-1 inline-block"
                >
                  Book a time<span className="sr-only"> with {artist.name}</span>
                </Link>
              )}
            </div>
          </div>
          {artist.designs.length > 0 && (
            <Strip designs={artist.designs} className="max-md:h-28 md:border-l md:border-hair" />
          )}
        </li>
      ))}
    </ul>
  );
}
