import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

const kept = globalThis as unknown as { aetchDb?: PrismaClient };

// with nothing set, pg would quietly try whatever happens to run on localhost:5432
const url = process.env.DATABASE_URL || 'postgresql://database-url-is-not-set.invalid/';

/** One client per process; kept across hot reloads so dev does not run out of connections. */
export const db = (kept.aetchDb ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
}));

export type Tx = Prisma.TransactionClient;

/**
 * Lets everything that names the same thing go one after the other, until the transaction ends.
 * Whoever needs more than one takes them in this order: client, artist, pair.
 */
export const oneAtATime = (tx: Tx, what: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${what}, 0))`;

/** True when a write was refused by the named unique index, exclusion or check constraint. */
export function violates(err: unknown, constraint: string): boolean {
  if (!(err instanceof Error)) return false;
  return JSON.stringify([err.message, 'meta' in err ? err.meta : null, String(err.cause)]).includes(
    constraint,
  );
}

export function isUniqueClash(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export function isMissing(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

/** For searching in a text. % and _ mean something to LIKE, and nothing to whoever typed them. */
export const containing = (text: string) => ({
  contains: text.replace(/[\\%_]/g, '\\$&'),
  mode: 'insensitive' as const,
});
