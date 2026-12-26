import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { placeOf, sayWhen } from '@/lib/dates';
import { inHours } from '@/lib/estimate';
import { money } from '@/lib/places';
import { findBookable, openTimes, planFor } from '@/server/bookings';
import type { PlateDesign } from '@/server/flash';
import { ButtonLink } from '@/ui/button';

const Step = ({ title, children }: { title: string; children: ReactNode }) => (
  <li className="flex flex-col gap-3 border-hair p-4 not-first:border-t sm:p-6 sm:not-first:border-t-0 sm:not-first:border-l">
    <h3 className="caps text-soft">{title}</h3>
    {children}
  </li>
);

/** One real drawing followed from the wall to the chair. Everything in it is looked up. */
export async function Journey({ design, widthCm }: { design: PlateDesign; widthCm: number }) {
  const artist = await findBookable(design.artist.slug);
  if (!artist?.takingBookings) return null;
  const plan = await planFor(artist, { design: design.id, widthCm });
  const { days } = await openTimes(artist, plan.minutes);
  const next = days.find(({ starts }) => starts.length)?.starts[0];
  if (!next) return null;

  const { slug, number, title, imageKey } = design;
  const picture = (src: string, alt: string) => (
    <span className="relative block aspect-square border border-hair bg-plate">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="18rem"
        className="object-contain p-4 mix-blend-multiply"
      />
    </span>
  );

  return (
    <section aria-labelledby="journey" className="border-b border-ink">
      <h2 id="journey" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
        One drawing, all the way
      </h2>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
        <Step title="On the wall">
          {picture(`/files/${imageKey}`, title)}
          <p>
            No. {number},{' '}
            <Link href={`/flash/${slug}`} className="link">
              {title}
            </Link>
            . {artist.name} drew it.
          </p>
        </Step>
        <Step title="On paper">
          <span className="relative block aspect-square border border-hair bg-plate">
            {/* eslint-disable-next-line @next/next/no-img-element -- made once, in one size */}
            <img
              src={`/files/${imageKey}/stencil`}
              alt={`The stencil of ${title}`}
              className="absolute inset-0 size-full object-contain p-4"
            />
          </span>
          <p>
            Only the lines, at the size you tried it on.{' '}
            <Link href={`/try-on?design=${slug}&stencil`} className="link">
              Print it
            </Link>{' '}
            and hold it to your arm.
          </p>
        </Step>
        <Step title="In the chair">
          <p className="gothic text-5xl">{inHours(plan.hours)}</p>
          <p>
            for {widthCm} cm across
            {plan.low != null && plan.high != null && (
              <>
                , about {money(plan.low, artist.currency)} to {money(plan.high, artist.currency)}
              </>
            )}
            . Worked out from its size, the detail in it and what {artist.name} takes an hour. The
            price is theirs to say.
          </p>
        </Step>
        <Step title="Next free time">
          <p className="gothic text-5xl">{sayWhen(next, artist.timeZone)}</p>
          <p>
            on the clock in {artist.city ?? placeOf(artist.timeZone)}. Asking for it holds it, and
            nobody else gets it while {artist.name} thinks about it.
          </p>
          <ButtonLink href={`/artists/${artist.slug}/book?design=${slug}`} className="self-start">
            Ask for a time
          </ButtonLink>
        </Step>
      </ol>
    </section>
  );
}
