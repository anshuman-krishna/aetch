import { z } from 'zod';
import { instantOf, readClockTime } from './clock';
import { details, keysOf, palettes, placements, styles } from './labels';
import { readSpot } from './map';
import { isTimeZone } from './places';

/** Shapes that more than one route takes. */

const line = (max: number) => z.string().trim().max(max);

export const byId = z.object({ id: z.cuid() });

export const username = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, 'use 3 to 30 letters, numbers, - or _');
export const byUsername = z.object({ username });

/** A site somebody wants linked: http(s) only, since anything else could run when clicked. */
export const website = z.url({ protocol: /^https?$/, error: 'start it with https://' }).max(200);

export const designFields = z.object({
  title: z.string({ error: 'give it a name' }).trim().min(1).max(80),
  notes: line(1000).nullish(),
  styles: z
    .array(z.enum(keysOf(styles)))
    .min(1, 'pick a style')
    .max(4, 'four styles at most'),
  placement: z.enum(keysOf(placements)).nullish(),
  palette: z.enum(keysOf(palettes)),
  detail: z.enum(keysOf(details)),
  minWidthCm: z.number().min(0.5).max(100).nullish(),
  oneOff: z.boolean().default(false),
});

export const timeZone = z.string().max(64).refine(isTimeZone, 'that is not a time zone');

export const artistFields = z.object({
  name: z.string({ error: 'what do you tattoo under?' }).trim().min(2).max(80),
  bio: line(2000).nullish(),
  styles: z.array(z.enum(keysOf(styles))).max(8, 'eight styles at most'),
  city: line(80).nullish(),
  country: line(80).nullish(),
  timeZone,
  hourlyRate: z.number().int().min(1).max(1_000_000).nullish(),
  currency: z.string().refine((code) => Intl.supportedValuesOf('currency').includes(code)),
  website: website.nullish(),
  instagram: z
    .string()
    .transform((name) => name.replace(/^@/, ''))
    .pipe(z.string().regex(/^[\w.]{1,30}$/, 'just the instagram name'))
    .nullish(),
  noticeHours: z.number().int().min(0).max(720).default(24),
  takingBookings: z.boolean().default(true),
});

export const shopFields = z.object({
  name: z.string({ error: 'what is it called?' }).trim().min(2).max(80),
  description: line(2000).nullish(),
  street: line(120).nullish(),
  postcode: line(20).nullish(),
  city: z.string({ error: 'which city?' }).trim().min(1).max(80),
  region: line(80).nullish(),
  country: z.string({ error: 'which country?' }).trim().min(1).max(80),
  /** where the pin goes: two numbers, or a link to a map that has them in it */
  spot: z
    .string()
    .max(500)
    .transform(readSpot)
    .refine((spot) => spot, 'that is not a place. try 38.7139, -9.1334')
    .nullish(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d ().-]{5,30}$/, 'that is not a phone number')
    .nullish(),
  email: z.email('that is not a mail address').max(200).nullish(),
  website: website.nullish(),
});

export const bySlug = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,90}$/) });

/** `?page=` as somebody may have typed it. */
export const pageNumber = z.coerce.number().int().min(1).max(500).catch(1);

const day = z.iso.date('that is not a day');

/** What somebody wants done: enough to say how long it takes and roughly what it costs. */
export const jobFields = z.object({
  design: z.cuid().nullish(),
  widthCm: z.coerce.number({ error: 'how wide, in cm?' }).min(0.5).max(100),
  placement: z.enum(keysOf(placements)).nullish(),
  palette: z.enum(keysOf(palettes)).nullish(),
});

export const bookingFields = jobFields
  .extend({
    artist: bySlug.shape.slug,
    shop: bySlug.shape.slug.nullish(),
    tryOn: z.cuid().nullish(),
    idea: line(2000).nullish(),
    startsAt: z.iso.datetime('pick a time').transform((text) => new Date(text)),
  })
  .refine(({ design, tryOn, idea }) => design || tryOn || (idea && idea.length >= 10), {
    path: ['idea'],
    error: 'tell them what you have in mind',
  });

export const bookingStep = z.object({
  to: z.enum(['CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']),
  note: line(1000).nullish(),
  /** only when saying yes */
  price: z.number().int().min(0).max(1_000_000).nullish(),
  minutes: z.coerce.number().int().multipleOf(30).min(30).max(720).nullish(),
});

const time = z
  .string()
  .transform(readClockTime)
  .refine((minutes) => minutes !== null, 'write it like 10:30')
  .transform((minutes) => minutes!);

export const weekFields = z
  .array(z.object({ weekday: z.number().int().min(0).max(6), opens: time, closes: time }))
  .max(7)
  .refine((week) => new Set(week.map(({ weekday }) => weekday)).size === week.length)
  .refine((week) => week.every(({ opens, closes }) => opens < closes), {
    error: 'close after you open',
  });

export const daysOffFields = z
  .object({ startsOn: day, endsOn: day, note: line(120).nullish() })
  .refine(({ startsOn, endsOn }) => startsOn <= endsOn, {
    path: ['endsOn'],
    error: 'the last day comes before the first',
  });

export const eventFields = z
  .object({
    name: z.string({ error: 'what is it called?' }).trim().min(2).max(120),
    description: line(4000).nullish(),
    venue: line(120).nullish(),
    city: z.string({ error: 'which city?' }).trim().min(1).max(80),
    country: z.string({ error: 'which country?' }).trim().min(1).max(80),
    website: website.nullish(),
    timeZone,
    startsOn: day,
    opens: time,
    endsOn: day,
    closes: time,
  })
  .transform(({ startsOn, opens, endsOn, closes, ...rest }) => ({
    ...rest,
    startsAt: instantOf(startsOn, opens, rest.timeZone),
    endsAt: instantOf(endsOn, closes, rest.timeZone),
  }))
  .refine(({ startsAt, endsAt }) => startsAt < endsAt, {
    path: ['endsOn'],
    error: 'it closes before it opens',
  });

export const reviewFields = z.object({
  rating: z.coerce.number({ error: 'pick from one to five' }).int().min(1).max(5),
  body: line(2000).nullish(),
});

/** What to draw. A cover-up can leave the idea open, everything else needs one. */
export const drawingFields = z
  .object({
    idea: line(500).nullish(),
    covers: line(500).nullish(),
    style: z.enum(keysOf(styles)).nullish(),
    placement: z.enum(keysOf(placements)).nullish(),
    palette: z.enum(keysOf(palettes)).default('BLACK'),
    detail: z.enum(keysOf(details)).default('MODERATE'),
  })
  .refine(({ idea, covers }) => (idea || covers || '').length >= 5, {
    path: ['idea'],
    error: 'say what it should show',
  });
