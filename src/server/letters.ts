import type { BookingStatus } from '@prisma/client';
import { placements } from '@/lib/labels';
import { placeOf, sayDay, sayTime, sayWhen } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { money } from '@/lib/places';
import { db, type Tx } from './db';
import { env } from './env';
import { later } from './later';
import { sendMail, type Mail } from './mail';
import type { Me } from './session';

/** Sends them once the answer is out. Nobody waits for a mail server. */
export function post(letters: (Mail | null)[]) {
  for (const mail of letters) if (mail) later('a letter', () => sendMail(mail));
}

const read = (id: string, tx: Pick<Tx, 'booking'> = db) =>
  tx.booking.findUnique({
    where: { id },
    include: {
      client: { select: { email: true } },
      artist: { select: { name: true, city: true, user: { select: { email: true } } } },
      design: { select: { title: true } },
      shop: { select: { name: true, street: true, postcode: true, city: true } },
    },
  });

type Read = NonNullable<Awaited<ReturnType<typeof read>>>;

const at = ({ startsAt, endsAt, timeZone, artist }: Read) =>
  `${sayDay(startsAt, timeZone)}, ${sayTime(startsAt, timeZone)} to ${sayTime(endsAt, timeZone)}, ${artist.city ?? placeOf(timeZone)} time`;

const what = ({ design, widthCm, placement }: Read) =>
  [
    design?.title ?? 'An idea of their own',
    widthCm && `${widthCm} cm`,
    placement && placements[placement].toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');

const letter = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join('\n\n');

const link = (path: string) => new URL(path, env().APP_URL).href;

export async function sayRequested(id: string) {
  const booking = await read(id);
  if (!booking) return;
  await sendMail({
    to: booking.artist.user.email,
    subject: `${booking.clientName} asks for ${sayWhen(booking.startsAt, booking.timeZone)}`,
    text: letter(
      at(booking),
      what(booking),
      booking.idea,
      `The time is held until ${sayWhen(booking.holdUntil, booking.timeZone)}. Say yes or no here:\n${link(`/bookings/${id}`)}`,
    ),
  });
}

const subjects: Partial<Record<BookingStatus, (who: string, when: string) => string>> = {
  CONFIRMED: (who, when) => `${who} said yes: ${when}`,
  DECLINED: (who, when) => `${who} cannot do ${when}`,
  CANCELLED: (who, when) => `${who} cancelled ${when}`,
  COMPLETED: (who) => `How was it with ${who}?`,
};

/** What the other side reads. A booking marked as missed is only a note in the diary, not a letter. */
export async function letterMoved(
  id: string,
  to: BookingStatus,
  by: 'client' | 'artist',
  tx: Pick<Tx, 'booking'>,
  { note, href = `/bookings/${id}` }: { note?: string | null; href?: string } = {},
): Promise<Mail | null> {
  const booking = await read(id, tx);
  const subject = subjects[to];
  if (!booking || !subject) return null;
  const { artist, client, clientName, shop, price, currency } = booking;
  const [who, address] =
    by === 'client' ? [clientName, artist.user.email] : [artist.name, client?.email];
  if (!address) return null;
  return {
    to: address,
    subject: subject(who, sayWhen(booking.startsAt, booking.timeZone)),
    text: letter(
      at(booking),
      to === 'CONFIRMED' &&
        shop &&
        [shop.name, shop.street, [shop.postcode, shop.city].filter(Boolean).join(' ')]
          .filter(Boolean)
          .join('\n'),
      to === 'CONFIRMED' && price != null && `Price: ${money(price, currency)}`,
      note && `${who} writes:\n${note}`,
      to === 'COMPLETED' && 'If you like, leave a few words for the next person.',
      link(href),
    ),
  };
}

export async function sayWritten(to: string, from: Me, body: string) {
  const reader = await db.user.findUnique({ where: { id: to }, select: { email: true } });
  if (!reader) return;
  await sendMail({
    to: reader.email,
    subject: `${nameOf(from)} wrote to you`,
    text: letter(body, `Answer here:\n${link(`/messages/${from.username}`)}`),
  });
}
