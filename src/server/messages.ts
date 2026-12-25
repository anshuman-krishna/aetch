import type { Prisma } from '@prisma/client';
import { db } from './db';
import { later } from './later';
import { sayWritten } from './letters';
import { assertWithin, HttpError } from './route';
import { nudge } from './live';
import type { Me } from './session';

const HOUR = 3_600_000;
export const PER_PAGE = 50;

/** Two people have one thread, whoever wrote first. */
const pairOf = (a: string, b: string) => [a, b].sort().join(' ');

const person = {
  id: true,
  name: true,
  username: true,
  image: true,
  suspendedAt: true,
  artist: { select: { slug: true } },
} satisfies Prisma.UserSelect;

type Person = Prisma.UserGetPayload<{ select: typeof person }>;

/**
 * Artists are here to be asked things. Anybody else hears only from artists they have a booking
 * with, and from people they wrote to first.
 */
async function mayWriteFirst(me: Me, { id, artist }: Person) {
  if (artist) return true;
  if (!me.artist) return false;
  return !!(await db.booking.findFirst({
    where: { clientId: id, artistId: me.artist.id },
    select: { id: true },
  }));
}

/** The thread with somebody, empty when it has not begun, or null when it is not yours to begin. */
export async function threadWith(me: Me, username: string, before?: string) {
  const them = await db.user.findUnique({ where: { username }, select: person });
  if (!them || them.id === me.id) return null;
  const conversation = await db.conversation.findUnique({
    where: { pair: pairOf(me.id, them.id) },
    select: { id: true, members: { where: { userId: me.id }, select: { lastReadAt: true } } },
  });
  if (!conversation && (them.suspendedAt || !(await mayWriteFirst(me, them)))) return null;

  const newest = conversation
    ? await db.message.findMany({
        where: { conversationId: conversation.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: PER_PAGE + 1,
        ...(before && { cursor: { id: before }, skip: 1 }),
      })
    : [];
  const lastReadAt = conversation?.members[0]?.lastReadAt ?? new Date(0);
  return {
    them,
    messages: newest
      .slice(0, PER_PAGE)
      .reverse()
      .map(({ id, body, createdAt, senderId }) => ({
        id,
        body,
        createdAt,
        mine: senderId === me.id,
      })),
    earlier: newest.length > PER_PAGE,
    unread: newest.some((one) => one.senderId === them.id && one.createdAt > lastReadAt),
  };
}

export async function sendMessage(me: Me, username: string, body: string) {
  const them = await db.user.findUnique({ where: { username }, select: person });
  if (!them || them.suspendedAt) throw new HttpError(404, 'nobody here goes by that name');
  if (them.id === me.id) throw new HttpError(400, 'that is you');
  const pair = pairOf(me.id, them.id);
  const begun = await db.message.findFirst({
    where: { conversation: { pair } },
    select: { id: true },
  });
  if (!begun) {
    if (!(await mayWriteFirst(me, them)))
      throw new HttpError(403, 'you can write to artists, and to people who booked you');
    await assertWithin('hello', me.id);
  }

  const now = new Date();
  const tell = await db.$transaction(async (tx) => {
    // both may write their first words at the same moment
    await tx.conversation.createMany({ data: { pair }, skipDuplicates: true });
    const { id: conversationId } = await tx.conversation.update({
      where: { pair },
      data: { lastMessageAt: now },
      select: { id: true },
    });
    await tx.conversationMember.createMany({
      data: [me.id, them.id].map((userId) => ({ conversationId, userId })),
      skipDuplicates: true,
    });
    await tx.message.create({ data: { conversationId, senderId: me.id, body, createdAt: now } });
    // whoever answers has read what is above
    await tx.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: me.id } },
      data: { lastReadAt: now },
    });
    await nudge([me.id, them.id], tx);

    // one letter until they have been back, and never two within an hour
    const { count } = await tx.conversationMember.updateMany({
      where: {
        conversationId,
        userId: them.id,
        OR: [
          { toldAt: null },
          {
            toldAt: { lt: new Date(now.getTime() - HOUR) },
            lastReadAt: { gt: tx.conversationMember.fields.toldAt },
          },
        ],
      },
      data: { toldAt: now },
    });
    return count > 0;
  });
  if (tell) later('a letter about a message', () => sayWritten(them.id, me, body));
}

/** Remembers how far somebody has read. Going back to an older page does not make it unread. */
export async function readUpTo(me: Me, username: string, id: string) {
  const message = await db.message.findFirst({
    where: {
      id,
      sender: { username },
      conversation: { members: { some: { userId: me.id } } },
    },
    select: { conversationId: true, createdAt: true },
  });
  if (!message) return;
  const { count } = await db.conversationMember.updateMany({
    where: {
      conversationId: message.conversationId,
      userId: me.id,
      OR: [{ lastReadAt: null }, { lastReadAt: { lt: message.createdAt } }],
    },
    data: { lastReadAt: message.createdAt },
  });
  if (count) await nudge([me.id]);
}

/** Everybody somebody writes with, the latest first. */
export async function threadsOf(me: Me) {
  const mine = await db.conversationMember.findMany({
    where: { userId: me.id, conversation: { messages: { some: {} } } },
    orderBy: { conversation: { lastMessageAt: 'desc' } },
    take: 100,
    select: {
      lastReadAt: true,
      conversation: {
        select: {
          members: { where: { userId: { not: me.id } }, select: { user: { select: person } } },
          messages: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1 },
        },
      },
    },
  });
  return mine.flatMap(({ lastReadAt, conversation: { members, messages } }) => {
    // nobody on the other side any more: they have deleted their account
    if (!members.length) return [];
    const [{ body, senderId, createdAt }] = messages;
    const mine = senderId === me.id;
    const unread = !mine && createdAt > (lastReadAt ?? new Date(0));
    return [{ them: members[0].user, body, createdAt, mine, unread }];
  });
}
