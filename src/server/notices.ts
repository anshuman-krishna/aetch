import type { NotificationKind, Prisma } from '@prisma/client';
import { db, type Tx } from './db';
import { nudge } from './live';

export interface Notice {
  kind: NotificationKind;
  /** what happened, as one plain sentence */
  text: string;
  /** a path of ours to go and see it */
  href: string;
  /** whose doing it is, for people who do not want to hear from them */
  from?: string;
}

/** Leaves a note for somebody. Pass the transaction it belongs to, so neither happens alone. */
export async function notify(userId: string, { from, ...notice }: Notice, tx: Tx = db) {
  if (from && (await tx.block.count({ where: { byId: userId, onId: from } }))) return;
  await tx.notification.create({ data: { userId, ...notice } });
  await nudge([userId], tx);
}

/** For things people do and undo: liking something twice is not news twice. */
export async function noticeOnce(userId: string, notice: Notice, tx: Tx) {
  const { kind, text, href } = notice;
  if (!(await tx.notification.count({ where: { userId, kind, text, href } })))
    await notify(userId, notice, tx);
}

/**
 * The latest ones. Looking at them is what makes them read, so whatever was read within the last
 * minute still counts as new.
 */
export async function noticesOf(userId: string) {
  const notices = await db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });
  const aMinuteAgo = new Date(Date.now() - 60_000);
  return notices.map((notice) => ({
    ...notice,
    isNew: !notice.readAt || notice.readAt > aMinuteAgo,
  }));
}

/** Marks what somebody has seen: everything about one page, or all there is. */
export async function markSeen(userId: string, href?: string) {
  const unread: Prisma.NotificationWhereInput = { userId, readAt: null, href };
  const { count } = await db.notification.updateMany({
    where: unread,
    data: { readAt: new Date() },
  });
  if (count) await nudge([userId]);
}

/** Whether the bell has something to say about this page. */
export const hasNews = async (userId: string, href: string) =>
  !!(await db.notification.findFirst({
    where: { userId, href, readAt: null },
    select: { id: true },
  }));
