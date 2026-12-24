import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

const kept = globalThis as unknown as { aetchDb?: PrismaClient };

/** One client per process; kept across hot reloads so dev does not run out of connections. */
export const db = (kept.aetchDb ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
}));

export type Tx = Prisma.TransactionClient;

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
