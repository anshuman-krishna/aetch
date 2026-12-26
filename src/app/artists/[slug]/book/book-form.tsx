'use client';

import type { Palette, Placement } from '@prisma/client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { send } from '@/lib/api';
import type { Day } from '@/lib/clock';
import { sayWhen } from '@/lib/dates';
import { inHours } from '@/lib/estimate';
import { palettes, placements } from '@/lib/labels';
import { money } from '@/lib/places';
import { Field } from '@/ui/field';
import { Select } from '@/ui/select';
import { SendForm } from '@/ui/send-form';
import { Times, type OpenTimes } from './times';

export interface Offer extends OpenTimes {
  minutes: number;
  sittings: number;
  hours: { from: number; to: number };
  low: number | null;
  high: number | null;
}

interface Props {
  artist: { name: string; slug: string; timeZone: string; currency: string };
  place: string;
  /** where they work, and whether somebody else runs it and reads what is asked */
  shops: { slug: string; name: string; city: string; readBy: boolean }[];
  /** the one they came from */
  shop?: string;
  design: { id: string; title: string } | null;
  /** pictures they kept, and the one they came with */
  tryOns: { id: string; imageKey: string; title: string }[];
  tryOn?: string;
  start: { widthCm: number; placement: Placement | null; palette: Palette };
  offer: Offer;
}

export function BookForm(props: Props) {
  const { artist, place, shops, shop, design, tryOns, tryOn, start } = props;
  const [offer, setOffer] = useState(props.offer);
  const [job, setJob] = useState(start);
  const [from, setFrom] = useState<Day>();
  const [startsAt, setStartsAt] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const asked = useRef('');

  // a bigger piece takes longer, and then other times are free
  const { widthCm, placement, palette } = job;
  const query = new URLSearchParams({
    widthCm: String(widthCm),
    ...(design && { design: design.id }),
    ...(placement && { placement }),
    ...(!design && { palette }),
    ...(from && { from }),
  }).toString();

  useEffect(() => {
    // the first answer came with the page
    if (!asked.current) {
      asked.current = query;
      return;
    }
    if (asked.current === query || !(widthCm >= 0.5 && widthCm <= 100)) return;
    asked.current = query;
    const soon = setTimeout(async () => {
      setBusy(true);
      try {
        const answer = await send<Offer>(
          `/api/artists/${artist.slug}/slots?${query}`,
          undefined,
          'GET',
        );
        // somebody typing gets several answers, and only the last question counts
        if (asked.current !== query) return;
        setError('');
        setOffer(answer);
        setStartsAt((now) => (answer.days.some(({ starts }) => starts.includes(now)) ? now : ''));
      } catch (err) {
        if (asked.current === query) setError((err as Error).message);
      } finally {
        if (asked.current === query) setBusy(false);
      }
    }, 300);
    return () => clearTimeout(soon);
  }, [query, widthCm, artist.slug]);

  const { hours, low, high, sittings, minutes } = offer;
  return (
    <SendForm
      to="/api/bookings"
      submit={
        startsAt ? `Ask for ${sayWhen(new Date(startsAt), artist.timeZone)}` : 'Ask for this time'
      }
      className="grid lg:grid-cols-2 [&>:last-child]:border-t [&>:last-child]:border-ink [&>:last-child]:p-4 sm:[&>:last-child]:px-6 lg:[&>:last-child]:col-span-2"
    >
      <input type="hidden" name="artist" value={artist.slug} />
      <input type="hidden" name="design" value={design?.id ?? ''} />
      <div className="grid content-start gap-5 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">What</h2>
        <Field label={design ? 'Anything they should know' : 'What you have in mind'}>
          {(ids) => (
            <textarea
              {...ids}
              name="idea"
              rows={4}
              maxLength={2000}
              minLength={design || tryOns.length ? undefined : 10}
              required={!design && !tryOns.length}
              className="field"
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="How wide, in cm">
            {(ids) => (
              <input
                {...ids}
                type="number"
                name="widthCm"
                min={0.5}
                max={100}
                step={0.5}
                required
                value={Number.isNaN(widthCm) ? '' : widthCm}
                onChange={({ target }) => setJob({ ...job, widthCm: target.valueAsNumber })}
                className="field"
              />
            )}
          </Field>
          <Field label="Where on you">
            {(ids) => (
              <Select
                {...ids}
                name="placement"
                options={placements}
                none="Not sure yet"
                value={placement ?? ''}
                onChange={({ target }) =>
                  setJob({ ...job, placement: (target.value as Placement) || null })
                }
              />
            )}
          </Field>
          {!design && (
            <Field label="Ink">
              {(ids) => (
                <Select
                  {...ids}
                  name="palette"
                  options={palettes}
                  value={palette}
                  onChange={({ target }) => setJob({ ...job, palette: target.value as Palette })}
                />
              )}
            </Field>
          )}
        </div>
        {tryOns.length > 0 && (
          <fieldset>
            <legend className="caps">Show them how it looks on you</legend>
            <p className="mt-1 text-sm text-soft">
              Only {artist.name} can open the picture, and only until the day after.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <TryOnChoice value="" title="No picture" chosen={!tryOn}>
                <span className="grid h-full place-items-center px-2 text-center text-sm">
                  no picture
                </span>
              </TryOnChoice>
              {tryOns.map(({ id, imageKey, title }) => (
                <TryOnChoice key={id} value={id} title={title} chosen={id === tryOn}>
                  <Image
                    src={`/files/${imageKey}`}
                    alt=""
                    fill
                    sizes="6rem"
                    className="object-cover"
                  />
                </TryOnChoice>
              ))}
            </div>
          </fieldset>
        )}
      </div>
      <div className="grid content-start gap-5 border-ink p-4 max-lg:border-t sm:p-6 lg:border-l">
        <h2 className="text-xl font-semibold">When</h2>
        <p role="status">
          Probably {inHours(hours)} of work
          {low !== null && high !== null && (
            <>
              , <span className="whitespace-nowrap">{money(low, artist.currency)}</span> to{' '}
              <span className="whitespace-nowrap">{money(high, artist.currency)}</span>
            </>
          )}
          .
          {sittings > 1 &&
            ` That is about ${sittings} sittings. This is the first, ${inHours({ from: minutes / 60, to: minutes / 60 })}.`}
        </p>
        <Times
          times={offer}
          zone={artist.timeZone}
          place={place}
          start={startsAt}
          busy={busy}
          onStart={setStartsAt}
          onTurn={setFrom}
        />
        <Where artist={artist.name} place={place} shops={shops} picked={shop} />
        {error && (
          <p role="alert" className="text-red">
            {error}
          </p>
        )}
      </div>
    </SendForm>
  );
}

/** Where it will be, and who reads the request because of it. */
function Where({
  artist,
  place,
  shops,
  picked,
}: {
  artist: string;
  place: string;
  shops: Props['shops'];
  picked?: string;
}) {
  if (!shops.length)
    return (
      <p>
        In {place}. {artist} has no shop there, so ask for the address.
      </p>
    );
  const [{ slug, name, city, readBy }] = shops;
  if (shops.length === 1)
    return (
      <p>
        <input type="hidden" name="shop" value={slug} />
        At {name}, {city}.
        {readBy &&
          ' Whoever runs the shop sees the request too, but not your picture or what the two of you write.'}
      </p>
    );
  return (
    <fieldset className="grid gap-2">
      <legend className="caps mb-2">Where</legend>
      {shops.map((shop) => (
        <label key={shop.slug} className="flex items-baseline gap-2">
          <input
            type="radio"
            name="shop"
            value={shop.slug}
            defaultChecked={shop.slug === picked}
            required
          />
          <span>
            {shop.name}, {shop.city}
          </span>
        </label>
      ))}
      {shops.some((shop) => shop.readBy) && (
        <p className="text-sm text-soft">
          Whoever runs the shop you pick sees the request too, but not your picture or what the two
          of you write.
        </p>
      )}
    </fieldset>
  );
}

function TryOnChoice({
  value,
  title,
  chosen,
  children,
}: {
  value: string;
  title: string;
  chosen: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="relative block h-28 w-22 cursor-pointer border border-soft bg-plate text-black hover:border-ink has-checked:outline-3 has-checked:outline-ink has-focus-visible:outline-violet">
      <input
        type="radio"
        name="tryOn"
        value={value}
        defaultChecked={chosen}
        aria-label={title}
        className="sr-only"
      />
      {children}
    </label>
  );
}
