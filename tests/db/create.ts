import { readdirSync, readFileSync } from 'node:fs';
import type { Config } from 'jest';
import { Client } from 'pg';
import { templateDatabase, workerDatabase } from './databases';

const MIGRATIONS = 'prisma/migrations';

async function on(url: string, sql: string[]) {
  const client = new Client(url);
  await client.connect();
  for (const statement of sql) await client.query(statement);
  await client.end();
}

/** Runs the real migrations once, then copies the result for each worker. */
export default async function create({ maxWorkers }: Config & { maxWorkers: number }) {
  const template = templateDatabase();
  const server = new URL(template);
  server.pathname = '/postgres';
  const name = template.pathname.slice(1);

  await on(server.href, [
    `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`,
    `CREATE DATABASE ${name}`,
  ]);
  const migrations = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readFileSync(`${MIGRATIONS}/${entry.name}/migration.sql`, 'utf8'));
  await on(template.href, migrations);

  const copies = Array.from({ length: maxWorkers }, (_, i) =>
    new URL(workerDatabase(String(i + 1))).pathname.slice(1),
  );
  await on(
    server.href,
    copies.flatMap((copy) => [
      `DROP DATABASE IF EXISTS ${copy} WITH (FORCE)`,
      `CREATE DATABASE ${copy} TEMPLATE ${name}`,
    ]),
  );
}
