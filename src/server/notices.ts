import type { NotificationKind, Prisma } from '@prisma/client';
import { db } from './db';

interface Notice {
  kind: NotificationKind;
  /** what happened, as one plain sentence */
  text: string;
  /** a path of ours to go and see it */
  href: string;
}

/** Leaves a note for somebody. Pass the transaction it belongs to, so neither happens alone. */
export async function notify(
  userId: string,
  notice: Notice,
  tx: Pick<Prisma.TransactionClient, 'notification'> = db,
) {
  await tx.notification.create({ data: { userId, ...notice } });
}
