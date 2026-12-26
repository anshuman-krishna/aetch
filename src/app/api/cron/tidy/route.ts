import { daysAgo } from '@/lib/dates';
import { dropPictures, expireHolds } from '@/server/bookings';
import { db } from '@/server/db';
import { route } from '@/server/route';

/** Closes requests nobody answered and throws out what has run out. Once a day will do, nothing waits for it. */
export const GET = route({ who: 'cron', limit: false }, async () => {
  const past = { lt: new Date() };
  const requests = await db.$transaction((tx) => expireHolds(tx));
  const [pictures, sessions, links, counters, notices] = await db.$transaction([
    dropPictures(),
    db.session.deleteMany({ where: { expires: past } }),
    db.verificationToken.deleteMany({ where: { expires: past } }),
    db.rateLimit.deleteMany({ where: { resetsAt: past } }),
    db.notification.deleteMany({
      where: { OR: [{ readAt: { lt: daysAgo(60) } }, { createdAt: { lt: daysAgo(365) } }] },
    }),
  ]);
  return {
    requests,
    pictures: pictures.count,
    sessions: sessions.count,
    links: links.count,
    counters: counters.count,
    notices: notices.count,
  };
});
