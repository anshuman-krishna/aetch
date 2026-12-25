import { createHmac } from 'node:crypto';
import { db } from './db';
import { env } from './env';

/** [times, seconds]: how often one person, or one address when nobody is signed in, may do a thing. */
const rules = {
  read: [300, 60],
  write: [60, 60],
  upload: [20, 600],
  message: [30, 60],
  hello: [10, 3600],
  booking: [10, 3600],
  report: [10, 3600],
  invite: [20, 3600],
  mail: [5, 900],
  signIn: [20, 900],
  code: [6, 900],
  view: [1, 3600],
  drawing: [10, 3600],
  drawingsToday: [0, 86_400],
} as const satisfies Record<string, readonly [times: number, seconds: number]>;

export type Rule = keyof typeof rules;

/**
 * Counts one use and says whether it was within the limit. The counting happens in postgres in a
 * single statement, so it holds across processes and needs no extra service.
 */
export async function take(rule: Rule, who: string, times: number = rules[rule][0]) {
  // addresses are personal data: keep a keyed digest, not the address
  const digest = createHmac('sha256', env().AUTH_SECRET).update(who).digest('base64url');
  const [row] = await db.$queryRaw<{ count: number; wait: number }[]>`
    INSERT INTO "RateLimit" AS held ("key", "count", "resetsAt")
    VALUES (${`${rule}:${digest}`}, 1, now() + ${rules[rule][1]}::int * interval '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN held."resetsAt" <= now() THEN 1 ELSE held."count" + 1 END,
      "resetsAt" = CASE WHEN held."resetsAt" <= now() THEN excluded."resetsAt" ELSE held."resetsAt" END
    RETURNING "count", ceil(extract(epoch FROM "resetsAt" - now()))::int AS wait`;
  return { ok: row.count <= times, retryAfter: row.wait };
}

/**
 * The caller's address as seen by the nearest trusted proxy. Everything further left in
 * x-forwarded-for was written by the caller and proves nothing.
 */
export function clientAddress(headers: Headers): string {
  const hops = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean);
  return hops.at(-env().TRUSTED_PROXIES) ?? hops[0] ?? 'unknown';
}
