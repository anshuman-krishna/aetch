import { readdirSync, readFileSync } from 'node:fs';
import { on, onServer, templateDatabase } from './databases';

const MIGRATIONS = 'prisma/migrations';

/** Runs the real migrations once. Each worker copies the result when it first needs a database. */
export default async function create() {
  const template = templateDatabase();
  const name = template.pathname.slice(1);
  await onServer(async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${name}`);
  });
  const migrations = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readFileSync(`${MIGRATIONS}/${entry.name}/migration.sql`, 'utf8'));
  await on(template, async (client) => {
    for (const migration of migrations) await client.query(migration);
  });
  process.env.TEST_RUN = `run ${Date.now()}`;
}
