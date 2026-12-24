import { db } from '@/server/db';
import { ownDatabase } from './databases';

beforeAll(async () => {
  if (await ownDatabase()) return;
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = 'public'`;
  await db.$executeRawUnsafe(
    `TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY CASCADE`,
  );
}, 30_000);

afterAll(() => db.$disconnect());
