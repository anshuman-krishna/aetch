import { Client } from 'pg';

const base = () =>
  new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://aetch:aetch@localhost:5433/aetch_test');

const nameOf = (url: URL) => url.pathname.slice(1);

/** The url of the template, which every worker's own database is copied from. */
export function templateDatabase(): URL {
  const url = base();
  // these databases are dropped and rebuilt, so refuse a name that looks like real data
  if (!/^\/\w*test\w*$/.test(url.pathname))
    throw new Error(`TEST_DATABASE_URL has to name a test database, not ${nameOf(url)}`);
  return url;
}

export function workerDatabase(worker = process.env.JEST_WORKER_ID ?? '1'): string {
  const url = templateDatabase();
  url.pathname += `_${worker}`;
  return url.href;
}

export async function on<T>(url: string | URL, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client(String(url));
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Runs something next to the test databases, not in one of them. */
export function onServer<T>(work: (client: Client) => Promise<T>) {
  const server = templateDatabase();
  server.pathname = '/postgres';
  return on(server, work);
}

/** Copies the template for this worker the first time in a run that it needs one. */
export function ownDatabase(): Promise<boolean> {
  const [own, run] = [nameOf(new URL(workerDatabase())), process.env.TEST_RUN];
  return onServer(async (client) => {
    const { rows } = await client.query(
      `SELECT shobj_description(oid, 'pg_database') AS run FROM pg_database WHERE datname = $1`,
      [own],
    );
    if (rows[0]?.run === run) return false;
    await client.query(`DROP DATABASE IF EXISTS ${own} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${own} TEMPLATE ${nameOf(templateDatabase())}`);
    await client.query(`COMMENT ON DATABASE ${own} IS '${run}'`);
    return true;
  });
}
