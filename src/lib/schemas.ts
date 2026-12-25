import { z } from 'zod';
import { details, keysOf, palettes, placements, styles } from './labels';
import { readSpot } from './map';
import { isTimeZone } from './places';

/** Shapes that more than one route takes. */

const line = (max: number) => z.string().trim().max(max);

export const byId = z.object({ id: z.cuid() });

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
