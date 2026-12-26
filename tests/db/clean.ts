import { db } from '@/server/db';
import { ownDatabase } from './databases';

// these ask whether an answer is right, not whether the computer is busy
jest.setTimeout(30_000);

beforeAll(async () => {
  if (await ownDatabase()) return;
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = 'public'`;
  await db.$executeRawUnsafe(
    `TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY CASCADE`,
  );
  // copying a database waits for a checkpoint, and that can take a while on a busy server
}, 120_000);

afterAll(() => db.$disconnect());
