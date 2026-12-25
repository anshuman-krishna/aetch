import { daysAgo } from '@/lib/dates';
import { expireHolds } from '@/server/bookings';
import { db } from '@/server/db';
import { route } from '@/server/route';

/** Closes requests nobody answered and throws out what has run out. Once a day will do, nothing waits for it. */
export const GET = route({ who: 'cron', limit: false }, async () => {
  const past = { lt: new Date() };
  const requests = await db.$transaction((tx) => expireHolds(tx));
  const [sessions, links, counters, notices] = await db.$transaction([
    db.session.deleteMany({ where: { expires: past } }),
    db.verificationToken.deleteMany({ where: { expires: past } }),
    db.rateLimit.deleteMany({ where: { resetsAt: past } }),
    db.notification.deleteMany({ where: { readAt: { lt: daysAgo(60) } } }),
  ]);
  return {
    requests,
    sessions: sessions.count,
    links: links.count,
    counters: counters.count,
    notices: notices.count,
  };
});
